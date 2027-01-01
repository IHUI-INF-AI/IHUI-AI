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
  ArrowDown,
  ArrowUp,
  Bold,
  ChevronRight,
  ClipboardPaste,
  Copy,
  FileText,
  ImagePlus,
  Italic,
  Lock,
  Plus,
  Palette,
  RotateCcw,
  Redo2,
  Save,
  Undo2,
  Sparkles,
  Strikethrough,
  Table2,
  Trash2,
  BarChart3,
  Underline,
  X,
} from 'lucide-react'
import { useTranslations } from 'next-intl'
import { Loading, Button, Textarea, NativeSelect, Input } from '@ihui/ui-react'
import { Checkbox } from '@/components/form'
import { Tooltip, confirmDialog } from '@/components/feedback'
import { toast } from '@/components/common'
import { downloadBlob } from '@/lib/download'
import { useOfficeCollabDocument } from '@/hooks/use-office-collab-document'
import { useBeforeUnloadGuard } from '@/hooks/use-before-unload-guard'
import { OfficeCollabPresence } from './office-collab-presence'
import { PptxAiOutlinePanel } from './pptx-ai-outline-panel'
import { buildAiOutlineBlankSlides, type PptxAiOutlineSlide } from './pptx-ai-outline'
import { PptxSpeakerNotesPanel } from './pptx-speaker-notes-panel'
import { PptxSlideRewritePanel, type PptxSlideRewriteResult } from './pptx-slide-rewrite-panel'
import { PptxBeautifyPanel } from './pptx-beautify-panel'
import {
  beautifyTextStyle,
  beautifyThemeOf,
  buildSlideBeautifyPlan,
  slideTemplateOf,
  type PptxBeautifyScope,
  type PptxBeautifyThemeId,
  type PptxSlideTemplateId,
} from './pptx-beautify'
import { collectSpeakerNotesPayload, type PptxSpeakerNotesPayload } from './pptx-speaker-notes'
import { readImageFileAsDataUrl } from '@/lib/office-image'
import {
  patchPptxSlideLayouts,
  type PptxSlideLayoutReason,
} from '@ihui/shared/utils/pptx-text-model'
import {
  defaultPptxImageBox,
  extractPptxEditorSeed,
  patchPptxEdits,
  type PptxChartData,
  type PptxChartEdit,
  type PptxDeckSlide,
  type PptxEditorSeed,
  type PptxShapeGroupOp,
  type PptxEditorReason,
  type PptxEditableChart,
  type PptxEditableImage,
  type PptxEditableShape,
  type PptxEditableTable,
  type PptxEditableTableCell,
  type PptxEditableTextBlock,
  type PptxImageCrop,
  type PptxLineEnd,
  type PptxNewImage,
  type PptxNewShape,
  type PptxNewTable,
  type PptxPatchReason,
  type PptxShapeGradient,
  type PptxShapeLayerMove,
  type PptxShapeLineDash,
  type PptxShapePreset,
  type PptxSlideBoxEdit,
  type PptxSlideSize,
  type PptxSlideCellEdit,
  type PptxSlideImageBoxEdit,
  type PptxSlideImageEdit,
  type PptxSlideLayerMove,
  type PptxSlideShapeEdit,
  type PptxSlideTableCellStyleEdit,
  type PptxTableCellStyleEdit,
  type PptxSlideTableGeometryEdit,
  type PptxSlideTableMergesEdit,
  type PptxSlideTableStructureEdit,
  type PptxSlideTextEdit,
  type PptxSlideTransition,
  type PptxSlideTransitionEffect,
  type PptxTableCellStyle,
  type PptxTableMerge,
  type PptxTableStructureOp,
  type PptxTableCellEdit,
  type PptxTextBoxGeometry,
  type PptxTextAlign,
  type PptxVerticalAlign,
  type PptxTextEdit,
  type PptxBulletStyle,
  type PptxTextStyle,
  type PptxTextAutoFit,
  type PptxTextStyleState,
  type PptxTimelineAnimation,
  type PptxTimelineEffect,
  type PptxTimelineTrigger,
} from '@/lib/pptx-revision'
import { semanticIconComponent } from '@/lib/generated/semantic-icons'

const MagicIcon = semanticIconComponent('aiMagic')

const PPTX_MIME = 'application/vnd.openxmlformats-officedocument.presentationml.presentation'
const SLIDE_SIZE_PRESETS: readonly {
  readonly id: string
  readonly cx: number
  readonly cy: number
  readonly labelKey: string
}[] = [
  { id: '16:9', cx: 12192000, cy: 6858000, labelKey: 'slideSizeWide' },
  { id: '4:3', cx: 9144000, cy: 6858000, labelKey: 'slideSizeStandard' },
  { id: '16:10', cx: 12192000, cy: 7620000, labelKey: 'slideSizeWide1610' },
]
function slideSizePresetId(cx: number, cy: number): string {
  for (const preset of SLIDE_SIZE_PRESETS) {
    if (Math.abs(cx - preset.cx) <= 1000 && Math.abs(cy - preset.cy) <= 1000) return preset.id
  }
  return 'custom'
}
function countTextMatches(text: string, query: string, matchCase: boolean): number {
  if (!query) return 0
  const escaped = query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const regex = new RegExp(escaped, matchCase ? 'g' : 'gi')
  return text.match(regex)?.length ?? 0
}
function replaceTextMatches(
  text: string,
  query: string,
  replacement: string,
  matchCase: boolean,
): { text: string; count: number } {
  if (!query) return { text, count: 0 }
  const escaped = query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const regex = new RegExp(escaped, matchCase ? 'g' : 'gi')
  let count = 0
  const next = text.replace(regex, () => {
    count += 1
    return replacement
  })
  return { text: count > 0 ? next : text, count }
}
const FONT_SIZE_OPTIONS = [12, 14, 16, 18, 20, 24, 28, 32, 36, 40, 48, 54, 60, 72]
const FONT_FAMILY_OPTIONS: readonly { readonly value: string; readonly labelKey: string }[] = [
  { value: '', labelKey: 'fontDefault' },
  { value: 'Microsoft YaHei', labelKey: 'fontMicrosoftYaHei' },
  { value: 'SimSun', labelKey: 'fontSimSun' },
  { value: 'SimHei', labelKey: 'fontSimHei' },
  { value: 'KaiTi', labelKey: 'fontKaiTi' },
  { value: 'Arial', labelKey: 'fontArial' },
  { value: 'Times New Roman', labelKey: 'fontTimesNewRoman' },
]
const LETTER_SPACING_OPTIONS: readonly { readonly value: number; readonly labelKey: string }[] = [
  { value: 0, labelKey: 'spacingStandard' },
  { value: 1, labelKey: 'spacingWide1' },
  { value: 2, labelKey: 'spacingWide2' },
  { value: 3, labelKey: 'spacingWide3' },
  { value: -1, labelKey: 'spacingTight1' },
]
const HIGHLIGHT_OPTIONS: readonly { readonly value: string; readonly labelKey: string }[] = [
  { value: '', labelKey: 'highlightNone' },
  { value: '#FFF176', labelKey: 'highlightYellow' },
  { value: '#BBF7D0', labelKey: 'highlightGreen' },
  { value: '#BFDBFE', labelKey: 'highlightBlue' },
  { value: '#FBCFE8', labelKey: 'highlightPink' },
  { value: '#FDE68A', labelKey: 'highlightOrange' },
]
const ALIGN_OPTIONS: readonly { readonly value: PptxTextAlign; readonly labelKey: string }[] = [
  { value: 'left', labelKey: 'alignLeft' },
  { value: 'center', labelKey: 'alignCenter' },
  { value: 'right', labelKey: 'alignRight' },
  { value: 'justify', labelKey: 'alignJustify' },
]
const VERTICAL_ALIGN_OPTIONS: readonly {
  readonly value: PptxVerticalAlign
  readonly labelKey: string
}[] = [
  { value: 'top', labelKey: 'verticalTop' },
  { value: 'center', labelKey: 'verticalCenter' },
  { value: 'bottom', labelKey: 'verticalBottom' },
]
const GEOMETRY_FIELDS: readonly {
  readonly key: keyof PptxTextBoxGeometry
  readonly labelKey: string
  readonly ariaKey: string
}[] = [
  { key: 'x', labelKey: 'geoLeft', ariaKey: 'geoLeftAria' },
  { key: 'y', labelKey: 'geoTop', ariaKey: 'geoTopAria' },
  { key: 'w', labelKey: 'geoWidth', ariaKey: 'geoWidthAria' },
  { key: 'h', labelKey: 'geoHeight', ariaKey: 'geoHeightAria' },
]
const BLANK_TITLE_STYLE: PptxTextStyleState = {
  fontSizePt: 32,
  bold: true,
  italic: false,
  underline: false,
  strike: false,
  fontFamily: '',
  letterSpacingPt: 0,
  color: '#111827',
  highlight: null,
  align: 'left',
  verticalAlign: 'top',
  lineSpacing: 100,
  bullet: 'none',
}
const BLANK_BODY_STYLE: PptxTextStyleState = {
  fontSizePt: 18,
  bold: false,
  italic: false,
  underline: false,
  strike: false,
  fontFamily: '',
  letterSpacingPt: 0,
  color: '#111827',
  highlight: null,
  align: 'left',
  verticalAlign: 'top',
  lineSpacing: 100,
  bullet: 'none',
}

interface UiTextBlock extends PptxEditableTextBlock {
  readonly patchText: string
  readonly patchStyle: PptxTextStyleState
  /** 用户在编辑面板中新增的文本框，写回时追加到幻灯片末尾。 */
  readonly added?: boolean
}

interface UiTableCell extends PptxEditableTableCell {
  readonly patchText: string
  readonly patchStyle: PptxTableCellStyle
}

const PPTX_CELL_BORDER_LINE_COLOR = '#94A3B8'

const DEFAULT_TABLE_CELL_STYLE: PptxTableCellStyle = {
  fontSizePt: 18,
  bold: false,
  italic: false,
  underline: false,
  color: '#111827',
  align: 'left',
  fill: null,
  borderWidthPt: null,
  borderColor: null, // stroke-exempt: 文档表格单元格内容边框默认值
}

const CELL_BORDER_WIDTH_OPTIONS: readonly { readonly value: string; readonly labelKey: string }[] =
  [
    { value: '', labelKey: 'borderDefault' },
    { value: '0', labelKey: 'borderNone' },
    { value: '0.5', labelKey: 'borderWidthValue' },
    { value: '1', labelKey: 'borderWidthValue' },
    { value: '1.5', labelKey: 'borderWidthValue' },
    { value: '2', labelKey: 'borderWidthValue' },
    { value: '3', labelKey: 'borderWidthValue' },
  ]

function sameCellStyle(a: PptxTableCellStyle, b: PptxTableCellStyle): boolean {
  return (
    a.fontSizePt === b.fontSizePt &&
    a.bold === b.bold &&
    a.italic === b.italic &&
    a.underline === b.underline &&
    (a.strike ?? false) === (b.strike ?? false) &&
    (a.highlight ?? null) === (b.highlight ?? null) &&
    (a.fontFamily ?? '') === (b.fontFamily ?? '') &&
    (a.letterSpacingPt ?? 0) === (b.letterSpacingPt ?? 0) &&
    a.color === b.color &&
    a.align === b.align &&
    a.fill === b.fill &&
    a.borderWidthPt === b.borderWidthPt &&
    a.borderColor === b.borderColor
  )
}

interface UiTable extends Omit<PptxEditableTable, 'cells'> {
  readonly cells: readonly UiTableCell[]
  /** 原始列宽、行高与合并区域，用于判断用户是否改过表格几何或合并结构。 */
  readonly sourceColumnWidths: readonly number[]
  readonly sourceRowHeights: readonly number[]
  readonly sourceMerges: readonly PptxTableMerge[]
  /** 本次在面板中新插入、尚未进入原文件的表格。 */
  readonly isNew?: boolean
}

function sameNumberList(a: readonly number[], b: readonly number[]): boolean {
  return a.length === b.length && a.every((value, index) => value === b[index])
}

function mergeSignature(merge: PptxTableMerge): string {
  return `${merge.row}:${merge.col}:${merge.rowSpan}:${merge.colSpan}`
}

function sameMerges(a: readonly PptxTableMerge[], b: readonly PptxTableMerge[]): boolean {
  if (a.length !== b.length) return false
  const left = a.map(mergeSignature).sort()
  const right = b.map(mergeSignature).sort()
  return left.every((value, index) => value === right[index])
}

interface UiImage extends PptxEditableImage {
  readonly patchSrc: string
  /** 用户在编辑面板中新增的图片，写回时追加到幻灯片末尾。 */
  readonly added?: boolean
}

type CollabUiImage = Omit<UiImage, 'patchSrc'> & { readonly patchSrc?: string }
type CollabUiSlide = Omit<UiSlide, 'images'> & { readonly images: readonly CollabUiImage[] }

interface ImageDraftState {
  readonly rotation: number
  readonly crop: PptxImageCrop
  readonly layer?: PptxShapeLayerMove
  readonly hyperlink: string
}

function imageDraftBase(
  image: Pick<PptxEditableImage, 'rotation' | 'crop' | 'hyperlink'>,
): ImageDraftState {
  return { rotation: image.rotation, crop: { ...image.crop }, hyperlink: image.hyperlink ?? '' }
}

function sameCrop(a: PptxImageCrop, b: PptxImageCrop): boolean {
  return (
    Math.abs(a.left - b.left) < 0.0005 &&
    Math.abs(a.top - b.top) < 0.0005 &&
    Math.abs(a.right - b.right) < 0.0005 &&
    Math.abs(a.bottom - b.bottom) < 0.0005
  )
}

interface UiShape extends PptxEditableShape {
  /** 用户在编辑面板中新增的形状，写回时追加到幻灯片末尾。 */
  readonly added?: boolean
}

const SHAPE_PRESET_OPTIONS: readonly {
  readonly value: PptxShapePreset
  readonly labelKey: string
}[] = [
  { value: 'rect', labelKey: 'shapeRect' },
  { value: 'roundRect', labelKey: 'shapeRoundRect' },
  { value: 'ellipse', labelKey: 'shapeEllipse' },
  { value: 'rightArrow', labelKey: 'shapeRightArrow' },
  { value: 'leftArrow', labelKey: 'shapeLeftArrow' },
  { value: 'downArrow', labelKey: 'shapeDownArrow' },
  { value: 'triangle', labelKey: 'shapeTriangle' },
  { value: 'diamond', labelKey: 'shapeDiamond' },
  { value: 'star5', labelKey: 'shapeStar5' },
  { value: 'line', labelKey: 'shapeLine' },
]

const SHAPE_FILL_OPTIONS: readonly { readonly value: string; readonly labelKey: string }[] = [
  { value: '', labelKey: 'fillNone' },
  { value: '#E5E7EB', labelKey: 'colorLightGray' },
  { value: '#DBEAFE', labelKey: 'colorLightBlue' },
  { value: '#DCFCE7', labelKey: 'colorLightGreen' },
  { value: '#FEF3C7', labelKey: 'colorLightYellow' },
  { value: '#FEE2E2', labelKey: 'colorLightRed' },
  { value: '#3B82F6', labelKey: 'colorBlue' },
  { value: '#22C55E', labelKey: 'colorGreen' },
  { value: '#F59E0B', labelKey: 'colorOrange' },
  { value: '#EF4444', labelKey: 'colorRed' },
  { value: '#111827', labelKey: 'colorDarkGray' },
]

const SLIDE_BACKGROUND_OPTIONS: readonly { readonly value: string; readonly labelKey: string }[] = [
  { value: '', labelKey: 'slideBgFollowMaster' },
  ...SHAPE_FILL_OPTIONS.filter((option) => option.value !== ''),
]

const SLIDE_TRANSITION_OPTIONS: readonly {
  readonly value: '' | PptxSlideTransitionEffect
  readonly labelKey: string
}[] = [
  { value: '', labelKey: 'transitionNone' },
  { value: 'fade', labelKey: 'transitionFade' },
  { value: 'push', labelKey: 'transitionPush' },
  { value: 'wipe', labelKey: 'transitionWipe' },
  { value: 'cut', labelKey: 'transitionCut' },
]

const SLIDE_TRANSITION_SPEED_OPTIONS: readonly {
  readonly value: PptxSlideTransition['speed']
  readonly labelKey: string
}[] = [
  { value: 'fast', labelKey: 'speedFast' },
  { value: 'med', labelKey: 'speedMedium' },
  { value: 'slow', labelKey: 'speedSlow' },
]

function sameTransition(a: PptxSlideTransition | null, b: PptxSlideTransition | null): boolean {
  return (
    a?.effect === b?.effect &&
    a?.speed === b?.speed &&
    (a?.advanceMs ?? undefined) === (b?.advanceMs ?? undefined)
  )
}

const SHAPE_LINE_OPTIONS: readonly { readonly value: string; readonly labelKey: string }[] = [
  { value: '', labelKey: 'borderNone' },
  { value: '#4B5563', labelKey: 'colorDarkGray' },
  { value: '#2563EB', labelKey: 'colorBlue' },
  { value: '#16A34A', labelKey: 'colorGreen' },
  { value: '#D97706', labelKey: 'colorOrange' },
  { value: '#DC2626', labelKey: 'colorRed' },
  { value: '#111827', labelKey: 'colorNearBlack' },
]

const SHAPE_LINE_WIDTH_OPTIONS = [0.5, 1, 2, 3, 4, 6] as const

const SHAPE_LINE_DASH_OPTIONS: readonly {
  readonly value: PptxShapeLineDash
  readonly labelKey: string
}[] = [
  { value: 'solid', labelKey: 'lineDashSolid' },
  { value: 'dash', labelKey: 'lineDashDash' },
  { value: 'dot', labelKey: 'lineDashDot' },
  { value: 'dashDot', labelKey: 'lineDashDashDot' },
]
const SHAPE_LINE_END_OPTIONS: readonly {
  readonly value: PptxLineEnd | ''
  readonly labelKey: string
}[] = [
  { value: '', labelKey: 'lineEndNone' },
  { value: 'arrow', labelKey: 'lineEndArrow' },
  { value: 'triangle', labelKey: 'lineEndTriangle' },
  { value: 'dot', labelKey: 'lineEndDot' },
]

const SHAPE_SHADOW_OPTIONS: readonly { readonly value: string; readonly labelKey: string }[] = [
  { value: 'none', labelKey: 'shadowNone' },
  { value: 'outer', labelKey: 'shadowOuter' },
]

const SHAPE_GRADIENT_OPTIONS: readonly {
  readonly value: string
  readonly labelKey: string
  readonly gradient: PptxShapeGradient | null
}[] = [
  { value: '', labelKey: 'gradientNone', gradient: null },
  {
    value: 'ocean',
    labelKey: 'gradientOcean',
    gradient: { from: '#38BDF8', to: '#1D4ED8', angle: 0 },
  },
  {
    value: 'sunset',
    labelKey: 'gradientSunset',
    gradient: { from: '#FDE68A', to: '#EA580C', angle: 0 },
  },
  {
    value: 'forest',
    labelKey: 'gradientForest',
    gradient: { from: '#86EFAC', to: '#047857', angle: 0 },
  },
  {
    value: 'violet',
    labelKey: 'gradientViolet',
    gradient: { from: '#C4B5FD', to: '#5B21B6', angle: 90 },
  },
  {
    value: 'slate',
    labelKey: 'gradientSlate',
    gradient: { from: '#E5E7EB', to: '#374151', angle: 90 },
  },
]

function sameGradient(
  a: PptxShapeGradient | null | undefined,
  b: PptxShapeGradient | null | undefined,
): boolean {
  if (!a && !b) return true
  if (!a || !b) return false
  return (
    a.from.toUpperCase() === b.from.toUpperCase() &&
    a.to.toUpperCase() === b.to.toUpperCase() &&
    Math.abs(a.angle - b.angle) < 0.001
  )
}

function shapeDraftBase(shape: UiShape): ShapeDraftState {
  return {
    preset: shape.preset,
    fill: shape.fill ?? '',
    fillGradient: shape.fillGradient ?? null,
    line: shape.line ?? '',
    lineWidth: shape.lineWidth > 0 ? shape.lineWidth : 1,
    lineDash: shape.lineDash ?? 'solid',
    lineHead: shape.lineHead ?? '',
    lineTail: shape.lineTail ?? '',
    shadow: shape.shadow ?? false,
    rotation: shape.rotation,
    opacity: shape.opacity ?? 100,
    flipH: shape.flipH ?? false,
    flipV: shape.flipV ?? false,
    hyperlink: shape.hyperlink ?? '',
    box: shape.box,
    layer: null,
  }
}

function colorOptionsWith(
  options: readonly { readonly value: string; readonly labelKey: string }[],
  current: string,
): readonly { readonly value: string; readonly labelKey: string }[] {
  if (!current || options.some((option) => option.value.toLowerCase() === current.toLowerCase())) {
    return options
  }
  return [...options, { value: current, labelKey: 'currentColor' }]
}

interface ShapeDraftState {
  readonly preset: PptxShapePreset
  readonly fill: string
  readonly fillGradient: PptxShapeGradient | null
  readonly line: string
  readonly lineWidth: number
  readonly lineDash: PptxShapeLineDash
  readonly lineHead: PptxLineEnd | ''
  readonly lineTail: PptxLineEnd | ''
  readonly shadow: boolean
  readonly rotation: number
  readonly opacity: number
  readonly flipH: boolean
  readonly flipV: boolean
  readonly hyperlink: string
  readonly box: PptxTextBoxGeometry
  readonly layer: PptxShapeLayerMove | null
}

type ShapeStyleSnapshot = Pick<
  ShapeDraftState,
  | 'fill'
  | 'fillGradient'
  | 'line'
  | 'lineWidth'
  | 'lineDash'
  | 'lineHead'
  | 'lineTail'
  | 'shadow'
  | 'opacity'
>

type UiChart = PptxEditableChart

function cloneChartData(data: PptxChartData): PptxChartData {
  return {
    chartType: data.chartType,
    title: data.title,
    categories: [...data.categories],
    series: data.series.map((series) => ({ name: series.name, values: [...series.values] })),
  }
}

function sameChartData(a: PptxChartData, b: PptxChartData): boolean {
  if (a.chartType !== b.chartType || a.title !== b.title) return false
  if (a.categories.length !== b.categories.length) return false
  for (let i = 0; i < a.categories.length; i += 1) {
    if (a.categories[i] !== b.categories[i]) return false
  }
  if (a.series.length !== b.series.length) return false
  for (let s = 0; s < a.series.length; s += 1) {
    const sa = a.series[s]!
    const sb = b.series[s]!
    if (sa.name !== sb.name || sa.values.length !== sb.values.length) return false
    for (let i = 0; i < sa.values.length; i += 1) {
      if (Math.abs(sa.values[i]! - sb.values[i]!) > 1e-6) return false
    }
  }
  return true
}

const PPTX_ANIMATION_EFFECT_OPTIONS: readonly { readonly value: PptxTimelineEffect; readonly labelKey: string }[] = [
  { value: 'appear', labelKey: 'animationEffectAppear' },
  { value: 'fade', labelKey: 'animationEffectFade' },
  { value: 'flyIn', labelKey: 'animationEffectFlyIn' },
  { value: 'zoom', labelKey: 'animationEffectZoom' },
  { value: 'spin', labelKey: 'animationEffectSpin' },
  { value: 'floatIn', labelKey: 'animationEffectFloatIn' },
  { value: 'wipe', labelKey: 'animationEffectWipe' },
  { value: 'dissolve', labelKey: 'animationEffectDissolve' },
  { value: 'wheel', labelKey: 'animationEffectWheel' },
  { value: 'bounce', labelKey: 'animationEffectBounce' },
  { value: 'path', labelKey: 'animationEffectPath' },
]

const PPTX_ANIMATION_TRIGGER_OPTIONS: readonly { readonly value: PptxTimelineTrigger; readonly labelKey: string }[] = [
  { value: 'onClick', labelKey: 'animationTriggerOnClick' },
  { value: 'withPrevious', labelKey: 'animationTriggerWithPrevious' },
  { value: 'afterPrevious', labelKey: 'animationTriggerAfterPrevious' },
]

function sameAnimations(
  a: readonly PptxTimelineAnimation[],
  b: readonly PptxTimelineAnimation[],
): boolean {
  if (a.length !== b.length) return false
  return a.every((item, index) => {
    const other = b[index]
    if (!other) return false
    return (
      item.sourceIndex === other.sourceIndex &&
      item.effect === other.effect &&
      item.trigger === other.trigger &&
      item.durationMs === other.durationMs &&
      (item.delayMs ?? 0) === (other.delayMs ?? 0) &&
      (item.repeatCount ?? 1) === (other.repeatCount ?? 1) &&
      (item.pathDx ?? 0) === (other.pathDx ?? 0) &&
      (item.pathDy ?? 0) === (other.pathDy ?? 0) &&
      (item.easing ?? 'none') === (other.easing ?? 'none')
    )
  })
}

interface UiSlide {
  readonly key: string
  readonly originIndex?: number
  readonly copyOfIndex?: number
  readonly blank: boolean
  readonly title: string
  readonly blocks: readonly UiTextBlock[]
  readonly tables: readonly UiTable[]
  readonly images: readonly UiImage[]
  readonly charts: readonly UiChart[]
  readonly shapes: readonly UiShape[]
  readonly notes: string | null
  readonly background: string | null
  readonly effectiveBackground: string
  readonly transition: PptxSlideTransition | null
  readonly hidden: boolean
  readonly otherShapeCount: number
}

/** 一次可撤销的演示文稿编辑快照：覆盖影响预览、改动计数与保存写回的全部编辑状态。 */
interface PptxEditorSnapshot {
  readonly slides: UiSlide[]
  readonly drafts: Record<string, string>
  readonly tableOpsDrafts: Record<string, PptxTableStructureOp[]>
  readonly cellStyleDrafts: Record<string, PptxTableCellStyle>
  readonly styleDrafts: Record<string, PptxTextStyleState>
  readonly boxDrafts: Record<string, PptxTextBoxGeometry>
  readonly blockLinkDrafts: Record<string, string>
  readonly tableLinkDrafts: Record<string, string>
  readonly imageDrafts: Record<string, string>
  readonly imageBoxDrafts: Record<string, PptxTextBoxGeometry>
  readonly imageDraftStates: Record<string, ImageDraftState>
  readonly shapeDrafts: Record<string, ShapeDraftState>
  readonly chartDrafts: Record<string, PptxChartData>
  readonly notesDrafts: Record<string, string>
  readonly backgroundDrafts: Record<string, string | null>
  readonly transitionDrafts: Record<string, PptxSlideTransition | null>
  readonly hiddenDrafts: Record<string, boolean>
  readonly slideSizeDraft: PptxSlideSize | null
  readonly layoutDrafts: Record<string, string>
  readonly groupOpsDrafts: Record<string, PptxShapeGroupOp[]>
  readonly animationDrafts: Record<string, readonly PptxTimelineAnimation[]>
  readonly autoFitDrafts: Record<string, PptxTextAutoFit>
}

const PPTX_HISTORY_LIMIT = 50

function uiSlidesFromSeed(seed: PptxEditorSeed): UiSlide[] {
  return seed.slides.map((slide) => {
    const key = `orig-${slide.index}`
    const blocks: UiTextBlock[] = slide.blocks.map((block) => ({
      ...block,
      id: `${key}:${block.sourceIndex}`,
      patchText: block.text,
      patchStyle: block.style,
    }))
    const tables: UiTable[] = slide.tables.map((table) => {
      const tableKey = `${key}:${table.sourceIndex}`
      return {
        ...table,
        id: tableKey,
        sourceColumnWidths: [...table.columnWidths],
        sourceRowHeights: [...table.rowHeights],
        sourceMerges: table.merges.map((merge) => ({ ...merge })),
        cells: table.cells.map((cell) => ({
          ...cell,
          id: `${tableKey}:${cell.row}:${cell.col}`,
          tableId: tableKey,
          patchText: cell.text,
          patchStyle: cell.style,
        })),
      }
    })
    const images: UiImage[] = slide.images.map((image) => ({
      ...image,
      id: `${key}:image:${image.sourceIndex}`,
      patchSrc: image.src,
    }))
    const charts: UiChart[] = slide.charts.map((chart, index) => ({
      ...chart,
      id: `${key}:chart:${index}`,
      data: cloneChartData(chart.data),
    }))
    const shapes: UiShape[] = slide.shapes.map((shape) => ({
      ...shape,
      id: `${key}:shape:${shape.sourceIndex}`,
    }))
    return {
      key,
      originIndex: slide.index,
      blank: false,
      title: slide.title,
      blocks,
      tables,
      images,
      charts,
      shapes,
      notes: slide.notes,
      background: slide.background,
      effectiveBackground: slide.effectiveBackground,
      transition: slide.transition,
      hidden: slide.hidden,
      otherShapeCount: slide.otherShapeCount,
    }
  })
}

function originalSourcesForSlide(seed: PptxEditorSeed | null, slide: UiSlide): readonly number[] {
  if (!seed || slide.blank) return []
  const sourceIndex = slide.copyOfIndex ?? slide.originIndex
  const sourceSlide = seed.slides.find((item) => item.index === sourceIndex)
  return sourceSlide?.blocks.map((block) => block.sourceIndex) ?? []
}

function deletedTextSourcesOf(seed: PptxEditorSeed | null, slide: UiSlide): number[] {
  if (!seed || slide.blank) return []
  const remaining = new Set(
    slide.blocks.filter((block) => !block.added).map((block) => block.sourceIndex),
  )
  return originalSourcesForSlide(seed, slide).filter((sourceIndex) => !remaining.has(sourceIndex))
}

function originalImageSourcesForSlide(
  seed: PptxEditorSeed | null,
  slide: UiSlide,
): readonly number[] {
  if (!seed || slide.blank) return []
  const sourceIndex = slide.copyOfIndex ?? slide.originIndex
  const sourceSlide = seed.slides.find((item) => item.index === sourceIndex)
  return sourceSlide?.images.map((image) => image.sourceIndex) ?? []
}

function deletedImageSourcesOf(seed: PptxEditorSeed | null, slide: UiSlide): number[] {
  if (!seed || slide.blank) return []
  const remaining = new Set(
    slide.images.filter((image) => !image.added).map((image) => image.sourceIndex),
  )
  return originalImageSourcesForSlide(seed, slide).filter(
    (sourceIndex) => !remaining.has(sourceIndex),
  )
}

function originalShapeSourcesForSlide(
  seed: PptxEditorSeed | null,
  slide: UiSlide,
): readonly number[] {
  if (!seed || slide.blank) return []
  const sourceIndex = slide.copyOfIndex ?? slide.originIndex
  const sourceSlide = seed.slides.find((item) => item.index === sourceIndex)
  return sourceSlide?.shapes.map((shape) => shape.sourceIndex) ?? []
}

function deletedShapeSourcesOf(seed: PptxEditorSeed | null, slide: UiSlide): number[] {
  if (!seed || slide.blank) return []
  const remaining = new Set(
    slide.shapes.filter((shape) => !shape.added).map((shape) => shape.sourceIndex),
  )
  return originalShapeSourcesForSlide(seed, slide).filter(
    (sourceIndex) => !remaining.has(sourceIndex),
  )
}

function safeHexColor(value: string): string {
  return /^#[0-9a-fA-F]{6}$/.test(value) ? value.toLowerCase() : '#111827'
}

function defaultAddedTextBoxBox(index: number, count: number): PptxTextBoxGeometry {
  const top = 0.58
  const bottom = 0.94
  const gap = 0.03
  const total = Math.max(1, count)
  const eachHeight = Math.max(
    0.08,
    Math.floor(((bottom - top - gap * (total - 1)) / total) * 10000) / 10000,
  )
  return {
    x: 0.07,
    y: Math.round((top + Math.max(0, index) * (eachHeight + gap)) * 10000) / 10000,
    w: 0.86,
    h: eachHeight,
  }
}

function displayBoxOf(block: UiTextBlock, slide: UiSlide): PptxTextBoxGeometry {
  if (!block.added) return block.box
  const added = slide.blocks.filter((item) => item.added)
  const index = added.findIndex((item) => item.id === block.id)
  return defaultAddedTextBoxBox(index, added.length)
}

function sameBox(a: PptxTextBoxGeometry, b: PptxTextBoxGeometry): boolean {
  return GEOMETRY_FIELDS.every((field) => Math.abs(a[field.key] - b[field.key]) < 0.0005)
}

function toggleButtonClass(active: boolean): string {
  return active ? 'bg-muted-soft text-foreground' : ''
}

function alignIconOf(align: PptxTextAlign) {
  if (align === 'center') return <AlignCenter className="h-3.5 w-3.5" />
  if (align === 'right') return <AlignRight className="h-3.5 w-3.5" />
  if (align === 'justify') return <AlignJustify className="h-3.5 w-3.5" />
  return <AlignLeft className="h-3.5 w-3.5" />
}

function stylePatchOf(base: PptxTextStyleState, next: PptxTextStyleState): PptxTextStyle | null {
  const patch: { -readonly [K in keyof PptxTextStyle]?: PptxTextStyle[K] } = {}
  if (next.fontSizePt !== base.fontSizePt) patch.fontSizePt = next.fontSizePt
  if (next.bold !== base.bold) patch.bold = next.bold
  if (next.italic !== base.italic) patch.italic = next.italic
  if (next.underline !== base.underline) patch.underline = next.underline
  if (next.strike !== base.strike) patch.strike = next.strike
  if (next.fontFamily !== base.fontFamily) patch.fontFamily = next.fontFamily
  if (next.letterSpacingPt !== base.letterSpacingPt) patch.letterSpacingPt = next.letterSpacingPt
  if (next.color !== base.color) patch.color = next.color
  if (next.highlight !== base.highlight) patch.highlight = next.highlight
  if (next.align !== base.align) patch.align = next.align
  if (next.verticalAlign !== base.verticalAlign) patch.verticalAlign = next.verticalAlign
  if (next.lineSpacing !== base.lineSpacing) patch.lineSpacing = next.lineSpacing
  if (next.bullet !== base.bullet) patch.bullet = next.bullet
  return Object.keys(patch).length > 0 ? patch : null
}

interface PptxEditPanelProps {
  readonly file: Blob
  readonly name: string
  readonly onClose: () => void
  /** 保存成功后把编辑稿交给查看器刷新预览。 */
  readonly onSaved?: (blob: Blob, name: string) => void
  /** 工作区文件 ID:传入后启用多人实时协同(幻灯片与全部编辑态字段)。 */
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

function editedFileName(name: string, suffix: string): string {
  const dot = name.lastIndexOf('.')
  return dot > 0 ? `${name.slice(0, dot)}-${suffix}${name.slice(dot)}` : `${name}-${suffix}.pptx`
}

function loadReasonText(reason: PptxEditorReason | undefined, t: (key: string) => string): string {
  switch (reason) {
    case 'zip-failed':
      return t('loadZip')
    case 'no-slides':
      return t('loadNoSlides')
    default:
      return t('loadInvalid')
  }
}

function patchReasonText(
  reason: PptxPatchReason | PptxSlideLayoutReason | undefined,
  t: (key: string) => string,
): string {
  switch (reason) {
    case 'zip-failed':
      return t('patchZip')
    case 'no-slides':
    case 'slide-missing':
      return t('patchStructure')
    case 'table-missing':
    case 'table-last-cell':
    case 'cell-missing':
      return t('patchCell')
    case 'image-invalid':
      return t('patchImageInvalid')
    case 'image-missing':
      return t('patchImageMissing')
    case 'hyperlink-invalid':
      return t('shapeLinkInvalid')
    case 'deck-failed':
      return t('patchDeckFailed')
    case 'xml-failed':
      return t('patchXmlFailed')
    case 'layout-missing':
    case 'invalid-layout':
      return t('patchLayoutFailed')
    case 'invalid-group':
      return t('patchShapeGroupFailed')
    default:
      return t('saveFailed')
  }
}

/**
 * 统一办公系统的演示文稿编辑面板：按幻灯片修改文本框内容、文字样式、位置尺寸、表格单元格内容、图片与演讲备注并写回 .pptx，
 * 保留原文件的版式与未改动的文字样式，导出为编辑稿而不覆盖原文件。
 */
export function PptxEditPanel({
  file,
  name,
  onClose,
  onSaved,
  collabFileId,
  registerSaveHandle,
  skipDownloadOnSave = false,
}: PptxEditPanelProps) {
  const t = useTranslations('pptxEdit')
  const [seed, setSeed] = React.useState<PptxEditorSeed | null>(null)
  const [layoutDrafts, setLayoutDrafts] = React.useState<Record<string, string>>({})
  const [groupOpsDrafts, setGroupOpsDrafts] = React.useState<Record<string, PptxShapeGroupOp[]>>({})
  const [animationDrafts, setAnimationDrafts] = React.useState<
    Record<string, readonly PptxTimelineAnimation[]>
  >({})
  const [autoFitDrafts, setAutoFitDrafts] = React.useState<Record<string, PptxTextAutoFit>>({})
  const [groupSelectDrafts, setGroupSelectDrafts] = React.useState<Record<string, number[]>>({})
  const [originalBytes, setOriginalBytes] = React.useState<ArrayBuffer | null>(null)
  const [slides, setSlides] = React.useState<UiSlide[]>([])
  const [drafts, setDrafts] = React.useState<Record<string, string>>({})
  const [tableOpsDrafts, setTableOpsDrafts] = React.useState<
    Record<string, PptxTableStructureOp[]>
  >({})
  const [tableSelections, setTableSelections] = React.useState<
    Record<string, { row: number; col: number }>
  >({})
  const [cellStyleDrafts, setCellStyleDrafts] = React.useState<Record<string, PptxTableCellStyle>>(
    {},
  )
  const [styleDrafts, setStyleDrafts] = React.useState<Record<string, PptxTextStyleState>>({})
  const [copiedTextStyle, setCopiedTextStyle] = React.useState<PptxTextStyleState | null>(null)
  const [copiedShapeStyle, setCopiedShapeStyle] = React.useState<ShapeStyleSnapshot | null>(null)
  const [aspectLockedBlocks, setAspectLockedBlocks] = React.useState<Record<string, boolean>>({})
  const [aspectLockedShapes, setAspectLockedShapes] = React.useState<Record<string, boolean>>({})
  const [aspectLockedImages, setAspectLockedImages] = React.useState<Record<string, boolean>>({})
  const [boxDrafts, setBoxDrafts] = React.useState<Record<string, PptxTextBoxGeometry>>({})
  const [blockLinkDrafts, setBlockLinkDrafts] = React.useState<Record<string, string>>({})
  const [tableLinkDrafts, setTableLinkDrafts] = React.useState<Record<string, string>>({})
  const [imageDrafts, setImageDrafts] = React.useState<Record<string, string>>({})
  const [imageBoxDrafts, setImageBoxDrafts] = React.useState<Record<string, PptxTextBoxGeometry>>(
    {},
  )
  const [imageDraftStates, setImageDraftStates] = React.useState<Record<string, ImageDraftState>>(
    {},
  )
  const [shapeDrafts, setShapeDrafts] = React.useState<Record<string, ShapeDraftState>>({})
  const [chartDrafts, setChartDrafts] = React.useState<Record<string, PptxChartData>>({})
  const [notesDrafts, setNotesDrafts] = React.useState<Record<string, string>>({})
  const [backgroundDrafts, setBackgroundDrafts] = React.useState<Record<string, string | null>>({})
  const [transitionDrafts, setTransitionDrafts] = React.useState<
    Record<string, PptxSlideTransition | null>
  >({})
  const [hiddenDrafts, setHiddenDrafts] = React.useState<Record<string, boolean>>({})
  const [slideSizeDraft, setSlideSizeDraft] = React.useState<PptxSlideSize | null>(null)
  const [findQuery, setFindQuery] = React.useState('')
  const [replaceQuery, setReplaceQuery] = React.useState('')
  const [findMatchCase, setFindMatchCase] = React.useState(false)
  const findInputRef = React.useRef<HTMLInputElement>(null)
  const [activeSlideKey, setActiveSlideKey] = React.useState<string>('')
  const [aiPanelOpen, setAiPanelOpen] = React.useState(false)
  const [rewriteOpen, setRewriteOpen] = React.useState(false)
  const [speakerNotesOpen, setSpeakerNotesOpen] = React.useState(false)
  const [beautifyOpen, setBeautifyOpen] = React.useState(false)
  const [loading, setLoading] = React.useState(true)
  const [loadError, setLoadError] = React.useState('')
  const [saving, setSaving] = React.useState(false)
  const nextSlideKey = React.useRef(1)
  const slideKeySession = React.useRef(
    `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`,
  )
  const nextBlockSource = React.useRef(1000)
  const nextImageSource = React.useRef(1000)
  const nextShapeSource = React.useRef(1000)
  const nextTableSource = React.useRef(1000)
  const imageInputRef = React.useRef<HTMLInputElement>(null)
  const imageInputTarget = React.useRef<string | null>(null)
  const historyRef = React.useRef<{
    past: PptxEditorSnapshot[]
    future: PptxEditorSnapshot[]
    present: PptxEditorSnapshot | null
  }>({ past: [], future: [], present: null })
  const restoringHistoryRef = React.useRef(false)
  const resetHistoryRef = React.useRef(true)
  const [historyState, setHistoryState] = React.useState({ canUndo: false, canRedo: false })
  useBeforeUnloadGuard(historyState.canUndo)

  const editorSnapshot = React.useMemo<PptxEditorSnapshot>(
    () => ({
      slides,
      drafts,
      tableOpsDrafts,
      cellStyleDrafts,
      styleDrafts,
      boxDrafts,
      blockLinkDrafts,
      tableLinkDrafts,
      imageDrafts,
      imageBoxDrafts,
      imageDraftStates,
      shapeDrafts,
      chartDrafts,
      notesDrafts,
      backgroundDrafts,
      transitionDrafts,
      hiddenDrafts,
      slideSizeDraft,
      layoutDrafts,
      groupOpsDrafts,
      animationDrafts,
      autoFitDrafts,
    }),
    [
      slides,
      drafts,
      tableOpsDrafts,
      cellStyleDrafts,
      styleDrafts,
      boxDrafts,
      blockLinkDrafts,
      tableLinkDrafts,
      imageDrafts,
      imageBoxDrafts,
      imageDraftStates,
      shapeDrafts,
      chartDrafts,
      notesDrafts,
      backgroundDrafts,
      transitionDrafts,
      hiddenDrafts,
      slideSizeDraft,
      layoutDrafts,
      groupOpsDrafts,
      animationDrafts,
      autoFitDrafts,
    ],
  )

  const restoreSnapshot = React.useCallback((snapshot: PptxEditorSnapshot) => {
    setSlides(snapshot.slides)
    setDrafts(snapshot.drafts)
    setTableOpsDrafts(snapshot.tableOpsDrafts)
    setCellStyleDrafts(snapshot.cellStyleDrafts)
    setStyleDrafts(snapshot.styleDrafts)
    setBoxDrafts(snapshot.boxDrafts)
    setBlockLinkDrafts(snapshot.blockLinkDrafts)
    setTableLinkDrafts(snapshot.tableLinkDrafts)
    setImageDrafts(snapshot.imageDrafts)
    setImageBoxDrafts(snapshot.imageBoxDrafts)
    setImageDraftStates(snapshot.imageDraftStates)
    setShapeDrafts(snapshot.shapeDrafts)
    setChartDrafts(snapshot.chartDrafts)
    setNotesDrafts(snapshot.notesDrafts)
    setBackgroundDrafts(snapshot.backgroundDrafts)
    setTransitionDrafts(snapshot.transitionDrafts)
    setHiddenDrafts(snapshot.hiddenDrafts)
    setSlideSizeDraft(snapshot.slideSizeDraft)
    setLayoutDrafts(snapshot.layoutDrafts)
    setGroupOpsDrafts(snapshot.groupOpsDrafts)
    setAnimationDrafts(snapshot.animationDrafts)
    setAutoFitDrafts(snapshot.autoFitDrafts)
    setTableSelections({})
    setActiveSlideKey((currentKey) =>
      snapshot.slides.some((slide) => slide.key === currentKey)
        ? currentKey
        : ((snapshot.slides.find((slide) => !slide.hidden) ?? snapshot.slides[0])?.key ?? ''),
    )
  }, [])

  const undo = React.useCallback(() => {
    const history = historyRef.current
    const previous = history.past[history.past.length - 1]
    if (!previous) return
    history.past = history.past.slice(0, -1)
    if (history.present) {
      history.future = [history.present, ...history.future].slice(0, PPTX_HISTORY_LIMIT)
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
      history.past = [...history.past.slice(-(PPTX_HISTORY_LIMIT - 1)), history.present]
    }
    history.present = next
    restoringHistoryRef.current = true
    restoreSnapshot(next)
    setHistoryState({ canUndo: history.past.length > 0, canRedo: history.future.length > 0 })
  }, [restoreSnapshot])

  const handleRootKeyDown = React.useCallback(
    (event: React.KeyboardEvent<HTMLDivElement>) => {
      const mod = event.metaKey || event.ctrlKey
      if (!mod) return
      const key = event.key.toLowerCase()
      if (key === 'z') {
        event.preventDefault()
        if (event.shiftKey) redo()
        else undo()
        return
      }
      if (key === 'y') {
        event.preventDefault()
        redo()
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
    history.past = [...history.past.slice(-(PPTX_HISTORY_LIMIT - 1)), history.present]
    history.future = []
    history.present = snapshot
    setHistoryState({ canUndo: history.past.length > 0, canRedo: false })
  }, [editorSnapshot, loading, loadError])

  React.useEffect(() => {
    let cancelled = false
    resetHistoryRef.current = true
    setLoading(true)
    setLoadError('')
    setSeed(null)
    setOriginalBytes(null)
    setSlides([])
    setActiveSlideKey('')
    setAiPanelOpen(false)
    setRewriteOpen(false)
    setSpeakerNotesOpen(false)
    setBeautifyOpen(false)
    setDrafts({})
    setTableOpsDrafts({})
    setTableSelections({})
    setCellStyleDrafts({})
    setStyleDrafts({})
    setBoxDrafts({})
    setBlockLinkDrafts({})
    setTableLinkDrafts({})
    setImageDrafts({})
    setImageBoxDrafts({})
    setImageDraftStates({})
    setShapeDrafts({})
    setChartDrafts({})
    setNotesDrafts({})
    setBackgroundDrafts({})
    setLayoutDrafts({})
    setGroupOpsDrafts({})
    setAnimationDrafts({})
    setAutoFitDrafts({})
    setGroupSelectDrafts({})
    setTransitionDrafts({})
    setHiddenDrafts({})
    setSlideSizeDraft(null)
    setFindQuery('')
    setReplaceQuery('')
    setFindMatchCase(false)
    nextSlideKey.current = 1
    nextBlockSource.current = 1000
    nextImageSource.current = 1000
    nextShapeSource.current = 1000
    nextTableSource.current = 1000
    imageInputTarget.current = null
    void file
      .arrayBuffer()
      .then(async (buffer) => {
        const result = await extractPptxEditorSeed(buffer)
        if (cancelled) return
        if (result.reason) {
          setLoadError(loadReasonText(result.reason, t))
          return
        }
        const nextSlides = uiSlidesFromSeed(result)
        setOriginalBytes(buffer)
        setSeed(result)
        setSlides(nextSlides)
        setActiveSlideKey(nextSlides[0]?.key ?? '')
      })
      .catch(() => {
        if (!cancelled) setLoadError(t('loadFailedRetry'))
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [file, t])

  const active = React.useMemo(
    () => slides.find((slide) => slide.key === activeSlideKey) ?? slides[0] ?? null,
    [activeSlideKey, slides],
  )
  const activeIndex = active ? slides.findIndex((slide) => slide.key === active.key) : -1
  const activeNumber = activeIndex >= 0 ? activeIndex + 1 : 0
  const originalSlideSize = React.useMemo<PptxSlideSize>(
    () => ({ cx: seed?.cx ?? 12192000, cy: seed?.cy ?? 6858000 }),
    [seed],
  )
  const activeSlideSize = slideSizeDraft ?? originalSlideSize
  const animationsOfSlide = React.useCallback(
    (slide: UiSlide): readonly PptxTimelineAnimation[] => {
      if (slide.blank || slide.copyOfIndex !== undefined || slide.originIndex === undefined)
        return []
      if (animationDrafts[slide.key] !== undefined) return animationDrafts[slide.key]!
      return seed?.slides.find((item) => item.index === slide.originIndex)?.animations ?? []
    },
    [animationDrafts, seed],
  )
  const activeSeedAnimations = React.useMemo(() => {
    if (!seed || !active || active.blank || active.copyOfIndex !== undefined)
      return [] as readonly PptxTimelineAnimation[]
    if (active.originIndex === undefined) return [] as readonly PptxTimelineAnimation[]
    return seed.slides.find((item) => item.index === active.originIndex)?.animations ?? []
  }, [active, seed])
  const activeAnimations = active ? animationsOfSlide(active) : []
  const activeAnimationsModified =
    active !== null &&
    animationDrafts[active.key] !== undefined &&
    !sameAnimations(animationDrafts[active.key]!, activeSeedAnimations)
  const activeAnimationSupported =
    active !== null && !active.blank && active.copyOfIndex === undefined && active.originIndex !== undefined
  const animationTargets = React.useMemo(() => {
    if (!active || active.blank || active.copyOfIndex !== undefined || active.originIndex === undefined)
      return [] as { readonly sourceIndex: number; readonly label: string }[]
    const seen = new Set<number>()
    const list: { readonly sourceIndex: number; readonly label: string }[] = []
    for (const block of active.blocks) {
      if (block.added || seen.has(block.sourceIndex)) continue
      seen.add(block.sourceIndex)
      const preview = block.text.trim().split('\n')[0]?.trim()
      list.push({
        sourceIndex: block.sourceIndex,
        label:
          block.name.trim() ||
          (preview ? preview.slice(0, 16) : t('animationShapeDefault', { n: block.sourceIndex })),
      })
    }
    for (const shape of active.shapes) {
      if (shape.added || seen.has(shape.sourceIndex)) continue
      seen.add(shape.sourceIndex)
      list.push({
        sourceIndex: shape.sourceIndex,
        label: shape.name.trim() || t('animationShapeDefault', { n: shape.sourceIndex }),
      })
    }
    return list
  }, [active, t])

  const updateAnimation = (index: number, patch: Partial<PptxTimelineAnimation>): void => {
    if (!active || !activeAnimationSupported) return
    const base = animationsOfSlide(active)
    const next = base.map((item, itemIndex) =>
      itemIndex === index ? { ...item, ...patch } : item,
    )
    setAnimationDrafts((prev) => ({ ...prev, [active.key]: next }))
  }

  const addAnimation = (): void => {
    if (!active || !activeAnimationSupported) return
    const first = animationTargets[0]
    if (!first) return
    const base = animationsOfSlide(active)
    setAnimationDrafts((prev) => ({
      ...prev,
      [active.key]: [
        ...base,
        {
          sourceIndex: first.sourceIndex,
          effect: 'fade',
          trigger: 'onClick',
          durationMs: 500,
        },
      ],
    }))
  }

  const removeAnimation = (index: number): void => {
    if (!active || !activeAnimationSupported) return
    const base = animationsOfSlide(active)
    setAnimationDrafts((prev) => ({
      ...prev,
      [active.key]: base.filter((_, itemIndex) => itemIndex !== index),
    }))
  }

  const slideSizeChanges =
    Math.abs(activeSlideSize.cx - originalSlideSize.cx) > 1 ||
    Math.abs(activeSlideSize.cy - originalSlideSize.cy) > 1
      ? 1
      : 0
  const activeSlidePreset = slideSizePresetId(activeSlideSize.cx, activeSlideSize.cy)
  const findMatchCount = React.useMemo(() => {
    if (!findQuery) return 0
    let count = 0
    for (const slide of slides) {
      for (const block of slide.blocks) {
        count += countTextMatches(drafts[block.id] ?? block.text, findQuery, findMatchCase)
      }
      for (const table of slide.tables) {
        for (const cell of table.cells) {
          count += countTextMatches(drafts[cell.id] ?? cell.text, findQuery, findMatchCase)
        }
      }
    }
    return count
  }, [slides, drafts, findQuery, findMatchCase])
  const handleReplaceAll = () => {
    if (!findQuery) return
    let total = 0
    const nextDrafts = { ...drafts }
    for (const slide of slides) {
      for (const block of slide.blocks) {
        const current = drafts[block.id] ?? block.text
        const result = replaceTextMatches(current, findQuery, replaceQuery, findMatchCase)
        if (result.count > 0) {
          nextDrafts[block.id] = result.text
          total += result.count
        }
      }
      for (const table of slide.tables) {
        for (const cell of table.cells) {
          const current = drafts[cell.id] ?? cell.text
          const result = replaceTextMatches(current, findQuery, replaceQuery, findMatchCase)
          if (result.count > 0) {
            nextDrafts[cell.id] = result.text
            total += result.count
          }
        }
      }
    }
    if (total === 0) {
      toast.error(t('findNoMatch'))
      return
    }
    setDrafts(nextDrafts)
    toast.success(t('replaceDone', { count: total }))
  }
  const activeNotes = active ? (notesDrafts[active.key] ?? active.notes ?? '') : ''
  const activeNotesModified = active ? activeNotes !== (active.notes ?? '') : false
  const activeBackground = active
    ? backgroundDrafts[active.key] !== undefined
      ? backgroundDrafts[active.key]
      : active.background
    : null
  const activeEffectiveBackground = active
    ? (activeBackground ?? active.effectiveBackground)
    : '#FFFFFF'
  const activeBackgroundModified = active ? activeBackground !== active.background : false
  const activeTransition = active
    ? transitionDrafts[active.key] !== undefined
      ? transitionDrafts[active.key]
      : active.transition
    : null
  const activeTransitionModified = active
    ? transitionDrafts[active.key] !== undefined &&
      !sameTransition(activeTransition ?? null, active.transition)
    : false
  const activeHidden = active ? (hiddenDrafts[active.key] ?? active.hidden) : false
  const activeHiddenModified = active ? activeHidden !== active.hidden : false
  const setHiddenDraft = (slideKey: string, hidden: boolean) => {
    setHiddenDrafts((prev) => ({ ...prev, [slideKey]: hidden }))
  }
  const hiddenChanges = React.useMemo(() => {
    let count = 0
    for (const slide of slides) {
      const draft = hiddenDrafts[slide.key]
      if (draft !== undefined && draft !== slide.hidden) count += 1
    }
    return count
  }, [hiddenDrafts, slides])
  const setBackgroundDraft = (slideKey: string, background: string | null) => {
    setBackgroundDrafts((prev) => ({ ...prev, [slideKey]: background }))
  }
  const setTransitionDraft = (slideKey: string, transition: PptxSlideTransition | null) => {
    setTransitionDrafts((prev) => ({ ...prev, [slideKey]: transition }))
  }
  const applyBackgroundToAllSlides = () => {
    if (!active) return
    const value = activeBackground ?? null
    setBackgroundDrafts((prev) => {
      const next = { ...prev }
      for (const slide of slides) next[slide.key] = value
      return next
    })
    toast.success(t('applyToAllSlidesDone'))
  }
  const applyTransitionToAllSlides = () => {
    if (!active) return
    const value = activeTransition ?? null
    setTransitionDrafts((prev) => {
      const next = { ...prev }
      for (const slide of slides) next[slide.key] = value
      return next
    })
    toast.success(t('applyToAllSlidesDone'))
  }
  const transitionChanges = React.useMemo(() => {
    let count = 0
    for (const slide of slides) {
      const draft = transitionDrafts[slide.key]
      if (draft !== undefined && !sameTransition(draft, slide.transition)) count += 1
    }
    return count
  }, [slides, transitionDrafts])
  const backgroundChanges = React.useMemo(() => {
    let count = 0
    for (const slide of slides) {
      const draft = backgroundDrafts[slide.key]
      if (draft !== undefined && draft !== slide.background) count += 1
    }
    return count
  }, [backgroundDrafts, slides])

  const layoutPathChanges = React.useMemo(() => {
    if (!seed) return 0
    let count = 0
    for (const slide of slides) {
      const draft = layoutDrafts[slide.key]
      if (!draft) continue
      const sourceIndex = slide.copyOfIndex ?? slide.originIndex
      const base =
        sourceIndex !== undefined
          ? seed.slides.find((item) => item.index === sourceIndex)?.layoutPath
          : seed.slides[0]?.layoutPath
      if (draft !== base) count += 1
    }
    return count
  }, [layoutDrafts, seed, slides])

  const groupOpChanges = React.useMemo(() => {
    if (!seed) return 0
    let count = 0
    for (const slide of slides) {
      if (slide.blank || slide.copyOfIndex !== undefined || slide.originIndex === undefined)
        continue
      count += groupOpsDrafts[slide.key]?.length ?? 0
    }
    return count
  }, [groupOpsDrafts, seed, slides])

  const animationChanges = React.useMemo(() => {
    if (!seed) return 0
    let count = 0
    for (const slide of slides) {
      const draft = animationDrafts[slide.key]
      if (draft === undefined) continue
      if (slide.blank || slide.copyOfIndex !== undefined || slide.originIndex === undefined) continue
      if (slide.originIndex === undefined) continue
      const base = seed.slides.find((item) => item.index === slide.originIndex)?.animations ?? []
      if (!sameAnimations(draft, base)) count += 1
    }
    return count
  }, [animationDrafts, seed, slides])

  const autoFitChanges = React.useMemo(() => {
    let count = 0
    for (const slide of slides) {
      if (slide.blank || slide.copyOfIndex !== undefined || slide.originIndex === undefined) continue
      for (const block of slide.blocks) {
        if (block.added) continue
        const draft = autoFitDrafts[block.id]
        if (draft === undefined) continue
        if (draft !== (block.autoFit ?? 'none')) count += 1
      }
    }
    return count
  }, [autoFitDrafts, slides])

  const contentChangedCount = React.useMemo(() => {
    let count = 0
    for (const slide of slides) {
      for (const block of slide.blocks) {
        if (block.added) continue
        const textChanged = (drafts[block.id] ?? block.text) !== block.text
        const styleDraft = styleDrafts[block.id]
        const styleChanged = styleDraft ? stylePatchOf(block.style, styleDraft) !== null : false
        if (textChanged || styleChanged) count += 1
      }
      for (const table of slide.tables) {
        if (!sameNumberList(table.columnWidths, table.sourceColumnWidths)) count += 1
        if (!sameNumberList(table.rowHeights, table.sourceRowHeights)) count += 1
        for (const cell of table.cells) {
          const styleDraft = cellStyleDrafts[cell.id]
          if ((drafts[cell.id] ?? cell.text) !== cell.text) count += 1
          if (styleDraft && !sameCellStyle(styleDraft, cell.style)) count += 1
        }
      }
    }
    return count
  }, [cellStyleDrafts, drafts, slides, styleDrafts])

  const structuralChanges = React.useMemo(() => {
    if (!seed) return 0
    let added = 0
    const kept: number[] = []
    for (const slide of slides) {
      if (slide.blank || slide.copyOfIndex !== undefined) {
        added += 1
        continue
      }
      if (slide.originIndex !== undefined) kept.push(slide.originIndex)
    }
    const keptSet = new Set(kept)
    const deleted = seed.slides.filter((slide) => !keptSet.has(slide.index)).length
    const expectedOrder = seed.slides
      .map((slide) => slide.index)
      .filter((index) => keptSet.has(index))
    const reordered = kept.some((value, index) => value !== expectedOrder[index])
    return added + deleted + (reordered ? 1 : 0)
  }, [seed, slides])

  const shapeChanges = React.useMemo(() => {
    if (!seed) return 0
    let count = 0
    for (const slide of slides) {
      count += slide.blocks.filter((block) => block.added).length
      count += deletedTextSourcesOf(seed, slide).length
    }
    return count
  }, [seed, slides])

  const layoutChanges = React.useMemo(() => {
    let count = 0
    for (const slide of slides) {
      for (const block of slide.blocks) {
        if (block.added) continue
        const draft = boxDrafts[block.id]
        if (draft && !sameBox(draft, block.box)) count += 1
      }
    }
    return count
  }, [boxDrafts, slides])

  const imageChanges = React.useMemo(() => {
    if (!seed) return 0
    let count = 0
    for (const slide of slides) {
      count += deletedImageSourcesOf(seed, slide).length
      for (const image of slide.images) {
        const currentDraft = imageDraftStates[image.id]
        const current = currentDraft ?? imageDraftBase(image)
        if (image.added) {
          count += 1
          continue
        }
        const currentSrc = imageDrafts[image.id] ?? image.src
        if (currentSrc !== image.patchSrc) count += 1
        const draft = imageBoxDrafts[image.id]
        if (draft && !sameBox(draft, image.box)) count += 1
        if (Math.abs(current.rotation - image.rotation) > 0.01) count += 1
        if (!sameCrop(current.crop, image.crop)) count += 1
        if (current.hyperlink.trim() !== (image.hyperlink ?? '')) count += 1
        if (current.layer) count += 1
      }
    }
    return count
  }, [imageBoxDrafts, imageDraftStates, imageDrafts, seed, slides])

  const notesChanges = React.useMemo(() => {
    let count = 0
    for (const slide of slides) {
      const draft = notesDrafts[slide.key]
      if (draft !== undefined && draft !== (slide.notes ?? '')) count += 1
    }
    return count
  }, [notesDrafts, slides])

  const basicShapeChanges = React.useMemo(() => {
    if (!seed) return 0
    let count = 0
    for (const slide of slides) {
      count += deletedShapeSourcesOf(seed, slide).length
      for (const shape of slide.shapes) {
        if (shape.added) {
          count += 1
          continue
        }
        const draft = shapeDrafts[shape.id]
        if (!draft) continue
        if (draft.layer) count += 1
        const styleChanged =
          draft.preset !== shape.preset ||
          (draft.fill || null) !== shape.fill ||
          !sameGradient(draft.fillGradient, shape.fillGradient ?? null) ||
          (draft.line || null) !== shape.line ||
          Math.abs(draft.lineWidth - shape.lineWidth) > 0.001 ||
          draft.lineDash !== (shape.lineDash ?? 'solid') ||
          draft.lineHead !== (shape.lineHead ?? '') ||
          draft.lineTail !== (shape.lineTail ?? '') ||
          draft.shadow !== (shape.shadow ?? false) ||
          Math.abs(draft.rotation - shape.rotation) > 0.01 ||
          draft.opacity !== (shape.opacity ?? 100) ||
          draft.flipH !== (shape.flipH ?? false) ||
          draft.flipV !== (shape.flipV ?? false) ||
          (draft.hyperlink.trim() || '') !== (shape.hyperlink ?? '') ||
          !sameBox(draft.box, shape.box)
        if (styleChanged) count += 1
      }
    }
    return count
  }, [seed, shapeDrafts, slides])

  const tableStructureChanges = React.useMemo(
    () => Object.values(tableOpsDrafts).reduce((sum, ops) => sum + ops.length, 0),
    [tableOpsDrafts],
  )
  const tableMergeChanges = React.useMemo(() => {
    let count = 0
    for (const slide of slides) {
      for (const table of slide.tables) {
        if (!sameMerges(table.merges, table.sourceMerges)) count += 1
      }
    }
    return count
  }, [slides])

  const newTablesCount = React.useMemo(
    () =>
      slides.reduce((sum, slide) => sum + slide.tables.filter((table) => table.isNew).length, 0),
    [slides],
  )
  const textLinkChanges = React.useMemo(() => {
    let count = 0
    for (const slide of slides) {
      if (slide.blank) continue
      for (const block of slide.blocks) {
        if (block.added) continue
        const draft = blockLinkDrafts[block.id]
        if (draft === undefined) continue
        if (draft.trim() !== (block.hyperlink ?? '')) count += 1
      }
    }
    return count
  }, [blockLinkDrafts, slides])

  const tableLinkChanges = React.useMemo(() => {
    let count = 0
    for (const slide of slides) {
      if (slide.blank) continue
      for (const table of slide.tables) {
        if (table.isNew) continue
        const draft = tableLinkDrafts[table.id]
        if (draft === undefined) continue
        if (draft.trim() !== (table.hyperlink ?? '')) count += 1
      }
    }
    return count
  }, [slides, tableLinkDrafts])

  const chartChanges = React.useMemo(() => {
    const seen = new Set<string>()
    let count = 0
    for (const slide of slides) {
      if (slide.blank || slide.copyOfIndex !== undefined) continue
      for (const chart of slide.charts) {
        if (seen.has(chart.chartPath)) continue
        seen.add(chart.chartPath)
        const draft = chartDrafts[chart.chartPath]
        if (draft && !sameChartData(draft, chart.data)) count += 1
      }
    }
    return count
  }, [slides, chartDrafts])

  const changedCount =
    contentChangedCount +
    chartChanges +
    textLinkChanges +
    tableLinkChanges +
    newTablesCount +
    tableStructureChanges +
    tableMergeChanges +
    structuralChanges +
    shapeChanges +
    basicShapeChanges +
    layoutChanges +
    imageChanges +
    notesChanges +
    backgroundChanges +
    transitionChanges +
    hiddenChanges +
    slideSizeChanges +
    layoutPathChanges +
    groupOpChanges +
    animationChanges +
    autoFitChanges
  const usesDeckPlan =
    slideSizeChanges > 0 ||
    textLinkChanges > 0 ||
    tableLinkChanges > 0 ||
    newTablesCount > 0 ||
    tableMergeChanges > 0 ||
    structuralChanges > 0 ||
    shapeChanges > 0 ||
    basicShapeChanges > 0 ||
    layoutChanges > 0 ||
    imageChanges > 0 ||
    notesChanges > 0 ||
    backgroundChanges > 0 ||
    transitionChanges > 0 ||
    hiddenChanges > 0 ||
    groupOpChanges > 0

  const slideTitleOf = (slide: UiSlide): string => {
    const first = slide.blocks[0]
    const text = first ? (drafts[first.id] ?? first.text) : ''
    const line = text
      .split('\n')
      .find((item) => item.trim())
      ?.trim()
    return line || (slide.blank ? t('newSlideTitle') : slide.title)
  }

  const slideIsModified = (slide: UiSlide): boolean => {
    if (slide.blank || slide.copyOfIndex !== undefined) return true
    if (deletedTextSourcesOf(seed, slide).length > 0) return true
    if (deletedImageSourcesOf(seed, slide).length > 0) return true
    if (slide.blocks.some((block) => block.added)) return true
    const blockChanged = slide.blocks.some((block) => {
      const styleDraft = styleDrafts[block.id]
      const boxDraft = boxDrafts[block.id]
      const linkDraft = blockLinkDrafts[block.id]
      return (
        (drafts[block.id] ?? block.text) !== block.text ||
        (styleDraft ? stylePatchOf(block.style, styleDraft) !== null : false) ||
        (boxDraft && !block.added ? !sameBox(boxDraft, block.box) : false) ||
        (linkDraft !== undefined && linkDraft.trim() !== (block.hyperlink ?? ''))
      )
    })
    if (blockChanged) return true
    if (
      slide.charts.some((chart) => {
        const draft = chartDrafts[chart.chartPath]
        return Boolean(draft && !sameChartData(draft, chart.data))
      })
    ) {
      return true
    }
    const imageChanged = slide.images.some((image) => {
      if (image.added) return true
      const srcDraft = imageDrafts[image.id]
      const boxDraft = imageBoxDrafts[image.id]
      const stateDraft = imageDraftStates[image.id]
      return (
        (srcDraft !== undefined && srcDraft !== image.patchSrc) ||
        (boxDraft !== undefined && !sameBox(boxDraft, image.box)) ||
        (stateDraft !== undefined &&
          (Math.abs(stateDraft.rotation - image.rotation) > 0.01 ||
            !sameCrop(stateDraft.crop, image.crop) ||
            stateDraft.hyperlink.trim() !== (image.hyperlink ?? '')))
      )
    })
    if (imageChanged) return true
    if (deletedShapeSourcesOf(seed, slide).length > 0) return true
    const shapeChanged = slide.shapes.some((shape) => {
      if (shape.added) return true
      const draft = shapeDrafts[shape.id]
      if (!draft) return false
      if (draft.layer) return true
      return (
        draft.preset !== shape.preset ||
        (draft.fill || null) !== shape.fill ||
        !sameGradient(draft.fillGradient, shape.fillGradient ?? null) ||
        (draft.line || null) !== shape.line ||
        Math.abs(draft.lineWidth - shape.lineWidth) > 0.001 ||
        draft.lineDash !== (shape.lineDash ?? 'solid') ||
        draft.lineHead !== (shape.lineHead ?? '') ||
        draft.lineTail !== (shape.lineTail ?? '') ||
        draft.shadow !== (shape.shadow ?? false) ||
        Math.abs(draft.rotation - shape.rotation) > 0.01 ||
        draft.opacity !== (shape.opacity ?? 100) ||
        draft.flipH !== (shape.flipH ?? false) ||
        draft.flipV !== (shape.flipV ?? false) ||
        (draft.hyperlink.trim() || '') !== (shape.hyperlink ?? '') ||
        !sameBox(draft.box, shape.box)
      )
    })
    if (shapeChanged) return true
    if ((notesDrafts[slide.key] ?? slide.notes ?? '') !== (slide.notes ?? '')) return true
    if (
      backgroundDrafts[slide.key] !== undefined &&
      backgroundDrafts[slide.key] !== slide.background
    )
      return true
    if (
      transitionDrafts[slide.key] !== undefined &&
      !sameTransition(transitionDrafts[slide.key]!, slide.transition)
    )
      return true
    if (hiddenDrafts[slide.key] !== undefined && hiddenDrafts[slide.key] !== slide.hidden)
      return true
    if (slide.tables.some((table) => table.isNew)) return true
    return slide.tables.some(
      (table) =>
        (tableOpsDrafts[table.id]?.length ?? 0) > 0 ||
        !sameNumberList(table.columnWidths, table.sourceColumnWidths) ||
        !sameNumberList(table.rowHeights, table.sourceRowHeights) ||
        !sameMerges(table.merges, table.sourceMerges) ||
        (tableLinkDrafts[table.id] !== undefined &&
          tableLinkDrafts[table.id]!.trim() !== (table.hyperlink ?? '')) ||
        table.cells.some((cell) => {
          const styleDraft = cellStyleDrafts[cell.id]
          return (
            (drafts[cell.id] ?? cell.text) !== cell.text ||
            (styleDraft ? !sameCellStyle(styleDraft, cell.style) : false)
          )
        }),
    )
  }

  const setNotesDraft = (slideKey: string, text: string) => {
    setNotesDrafts((prev) => ({ ...prev, [slideKey]: text }))
  }

  const buildSpeakerNotesPayload = (): PptxSpeakerNotesPayload | null => {
    if (!active) return null
    return collectSpeakerNotesPayload(
      activeNumber,
      active.blocks.map((block) => drafts[block.id] ?? block.text),
    )
  }

  const applySpeakerNotes = (script: string, mode: 'append' | 'replace') => {
    if (!active) return
    const current = notesDrafts[active.key] ?? active.notes ?? ''
    const next =
      mode === 'replace'
        ? script
        : current.trim()
          ? `${current.replace(/\s+$/, '')}\n\n${script}`
          : script
    setNotesDraft(active.key, next)
    setSpeakerNotesOpen(false)
    toast.success(t('aiSpeakerApplied'))
  }

  const applySlideRewrite = (result: PptxSlideRewriteResult) => {
    if (!active) return
    const slide = active
    const updates: Record<string, string> = {}
    let nextBlocks = slide.blocks
    const usedNames = new Set(slide.blocks.map((block) => block.name))
    const nextAddedBlock = (
      style: typeof BLANK_TITLE_STYLE,
      box: PptxTextBoxGeometry,
      text: string,
      paragraphCount: number,
    ): UiTextBlock => {
      let ordinal = 1
      while (usedNames.has(t('textBoxName', { index: ordinal }))) ordinal += 1
      const name = t('textBoxName', { index: ordinal })
      usedNames.add(name)
      const sourceIndex = nextBlockSource.current++
      return {
        id: `${slide.key}:added:${sourceIndex}`,
        slideIndex: activeNumber,
        sourceIndex,
        name,
        text,
        paragraphCount,
        style,
        box,
        patchText: '',
        patchStyle: style,
        added: true,
      }
    }
    const bodyText =
      result.points.length > 0 ? result.points.map((point) => `• ${point}`).join('\n') : ''

    if (nextBlocks.length === 0) {
      const addedBlocks: UiTextBlock[] = [
        nextAddedBlock(BLANK_TITLE_STYLE, { x: 0.07, y: 0.08, w: 0.86, h: 0.18 }, result.title, 1),
      ]
      if (bodyText) {
        addedBlocks.push(
          nextAddedBlock(
            BLANK_BODY_STYLE,
            defaultAddedTextBoxBox(0, 1),
            bodyText,
            result.points.length,
          ),
        )
      }
      nextBlocks = addedBlocks
    } else {
      const titleBlock = slide.blocks[0]
      if (titleBlock) updates[titleBlock.id] = result.title
      if (bodyText) {
        const bodyBlock = slide.blocks.find((block, index) => {
          if (index === 0) return false
          if (block.sourceIndex === 1) return true
          const text = drafts[block.id] ?? block.text
          return /内容|正文|content|body/i.test(block.name) || text.includes('\n')
        })
        if (bodyBlock) {
          updates[bodyBlock.id] = bodyText
        } else {
          const addedCount = slide.blocks.filter((block) => block.added).length
          nextBlocks = [
            ...slide.blocks,
            nextAddedBlock(
              BLANK_BODY_STYLE,
              defaultAddedTextBoxBox(addedCount, addedCount + 1),
              bodyText,
              result.points.length,
            ),
          ]
        }
      }
    }

    if (nextBlocks !== slide.blocks) {
      setSlides((prev) =>
        prev.map((item) => (item.key === slide.key ? { ...item, blocks: nextBlocks } : item)),
      )
    }
    if (Object.keys(updates).length > 0) {
      setDrafts((prev) => ({ ...prev, ...updates }))
    }
    setRewriteOpen(false)
    toast.success(t('aiRewriteApplied'))
  }

  const applyBeautifyToSlides = (targets: readonly UiSlide[], themeId: PptxBeautifyThemeId) => {
    const theme = beautifyThemeOf(themeId)
    const blockStyles: Record<string, PptxTextStyleState> = {}
    const cellStyles: Record<string, PptxTableCellStyle> = {}
    const backgrounds: Record<string, string | null> = {}
    const shapeUpdates: Record<string, ShapeDraftState> = {}
    const addedShapesBySlide = new Map<string, UiShape[]>()
    const accentName = t('beautifyAccentName')
    for (const target of targets) {
      const plan = buildSlideBeautifyPlan(target, theme)
      Object.assign(blockStyles, plan.blocks)
      Object.assign(cellStyles, plan.cells)
      backgrounds[target.key] = plan.background
      const accent = target.shapes.find((shape) => shape.name === accentName)
      if (accent) {
        const base = shapeDrafts[accent.id] ?? shapeDraftBase(accent)
        shapeUpdates[accent.id] = {
          ...base,
          fill: plan.accentFill,
          fillGradient: null,
          line: '',
          lineWidth: 0,
          lineDash: 'solid',
          shadow: false,
        }
      } else {
        const sourceIndex = nextShapeSource.current++
        const slideIndex = slides.findIndex((item) => item.key === target.key) + 1
        addedShapesBySlide.set(target.key, [
          {
            id: `${target.key}:shape:${sourceIndex}`,
            slideIndex: slideIndex > 0 ? slideIndex : 1,
            sourceIndex,
            name: accentName,
            preset: 'rect',
            fill: plan.accentFill,
            fillGradient: null,
            line: '',
            lineWidth: 0,
            lineDash: 'solid',
            shadow: false,
            rotation: 0,
            opacity: 100,
            box: { x: 0.06, y: 0.065, w: 0.09, h: 0.018 },
            added: true,
          },
        ])
      }
    }
    if (Object.keys(blockStyles).length > 0) {
      setStyleDrafts((prev) => ({ ...prev, ...blockStyles }))
    }
    if (Object.keys(cellStyles).length > 0) {
      setCellStyleDrafts((prev) => ({ ...prev, ...cellStyles }))
    }
    setBackgroundDrafts((prev) => ({ ...prev, ...backgrounds }))
    if (Object.keys(shapeUpdates).length > 0) {
      setShapeDrafts((prev) => ({ ...prev, ...shapeUpdates }))
    }
    if (addedShapesBySlide.size > 0) {
      setSlides((prev) =>
        prev.map((slide) => {
          const additions = addedShapesBySlide.get(slide.key)
          return additions ? { ...slide, shapes: [...slide.shapes, ...additions] } : slide
        }),
      )
    }
  }

  const applyBeautify = (themeId: PptxBeautifyThemeId, scope: PptxBeautifyScope) => {
    if (!active) return
    const targets = scope === 'all' ? slides : [active]
    applyBeautifyToSlides(targets, themeId)
    toast.success(t('beautifyApplied', { count: targets.length }))
  }

  const insertTemplateSlide = (templateId: PptxSlideTemplateId, themeId: PptxBeautifyThemeId) => {
    if (!active) return
    const template = slideTemplateOf(templateId)
    const theme = beautifyThemeOf(themeId)
    const key = `tpl-${slideKeySession.current}-${nextSlideKey.current++}`
    const slideIndex = activeNumber || 1
    const bodyLines = template.body ? template.body.split('\n').length : 1
    const titleStyle = beautifyTextStyle(BLANK_TITLE_STYLE, 'title', theme)
    const bodyStyle = beautifyTextStyle(BLANK_BODY_STYLE, 'body', theme)
    const nextSlide: UiSlide = {
      key,
      blank: true,
      title: template.title,
      notes: null,
      background: null,
      effectiveBackground: theme.background,
      transition: null,
      hidden: false,
      otherShapeCount: 0,
      blocks: [
        {
          id: `${key}:0`,
          slideIndex,
          sourceIndex: 0,
          name: t('titlePlaceholderName'),
          text: template.title,
          paragraphCount: 1,
          style: titleStyle,
          box: { x: 0.07, y: 0.08, w: 0.86, h: 0.18 },
          patchText: '',
          patchStyle: BLANK_TITLE_STYLE,
        },
        {
          id: `${key}:1`,
          slideIndex,
          sourceIndex: 1,
          name: t('bodyPlaceholderName'),
          text: template.body,
          paragraphCount: bodyLines,
          style: bodyStyle,
          box: { x: 0.07, y: 0.32, w: 0.86, h: 0.55 },
          patchText: '',
          patchStyle: BLANK_BODY_STYLE,
        },
      ],
      tables: [],
      images: [],
      charts: [],
      shapes: [],
    }
    const activeKey = active.key
    setSlides((prev) => {
      const index = prev.findIndex((item) => item.key === activeKey)
      const next = [...prev]
      next.splice(index >= 0 ? index + 1 : prev.length, 0, nextSlide)
      return next
    })
    setActiveSlideKey(key)
    applyBeautifyToSlides([nextSlide], themeId)
    toast.success(t('templateInserted', { name: t(template.labelKey) }))
  }

  const setDraft = (id: string, text: string) => {
    setDrafts((prev) => ({ ...prev, [id]: text }))
  }

  const setBlockStyle = (block: UiTextBlock, patch: Partial<PptxTextStyleState>) => {
    setStyleDrafts((prev) => {
      const base = prev[block.id] ?? block.style
      return { ...prev, [block.id]: { ...base, ...patch } }
    })
  }

  const setBlockBox = (
    block: UiTextBlock,
    field: keyof PptxTextBoxGeometry,
    percentValue: number,
  ) => {
    if (!active || !Number.isFinite(percentValue)) return
    const min = field === 'w' || field === 'h' ? 1 : 0
    const percent = Math.min(100, Math.max(min, percentValue))
    const base = boxDrafts[block.id] ?? displayBoxOf(block, active)
    const next: PptxTextBoxGeometry = { ...base, [field]: Math.round(percent) / 100 }
    if (
      aspectLockedBlocks[block.id] &&
      (field === 'w' || field === 'h') &&
      base.w > 0 &&
      base.h > 0
    ) {
      const ratio = base.w / base.h
      if (field === 'w') {
        next.h = Math.min(1, Math.max(0.01, next.w / ratio))
      } else {
        next.w = Math.min(1, Math.max(0.01, next.h * ratio))
      }
    }
    setBoxDrafts((prev) => ({
      ...prev,
      [block.id]: next,
    }))
  }

  const setBlockLink = (block: UiTextBlock, value: string) => {
    setBlockLinkDrafts((prev) => ({ ...prev, [block.id]: value }))
  }

  const setTableLink = (table: UiTable, value: string) => {
    setTableLinkDrafts((prev) => ({ ...prev, [table.id]: value }))
  }

  const resetBlock = (block: UiTextBlock) => {
    setDrafts((prev) => {
      const next = { ...prev }
      delete next[block.id]
      return next
    })
    setStyleDrafts((prev) => {
      const next = { ...prev }
      delete next[block.id]
      return next
    })
    setBoxDrafts((prev) => {
      const next = { ...prev }
      delete next[block.id]
      return next
    })
    setBlockLinkDrafts((prev) => {
      if (!(block.id in prev)) return prev
      const next = { ...prev }
      delete next[block.id]
      return next
    })
  }

  const resetTable = (table: UiTable) => {
    setDrafts((prev) => {
      const next = { ...prev }
      for (const key of Object.keys(next)) {
        if (key.startsWith(`${table.id}:`)) delete next[key]
      }
      return next
    })
    setTableOpsDrafts((prev) => {
      if (!(table.id in prev)) return prev
      const next = { ...prev }
      delete next[table.id]
      return next
    })
    setTableLinkDrafts((prev) => {
      if (!(table.id in prev)) return prev
      const next = { ...prev }
      delete next[table.id]
      return next
    })
    setTableSelections((prev) => {
      if (!(table.id in prev)) return prev
      const next = { ...prev }
      delete next[table.id]
      return next
    })
    setCellStyleDrafts((prev) => {
      const next = { ...prev }
      for (const key of Object.keys(next)) {
        if (key.startsWith(`${table.id}:`)) delete next[key]
      }
      return next
    })
    if (!seed || !active) return
    const sourceIndex = active.copyOfIndex ?? active.originIndex
    const baselineTable = seed.slides
      .find((slide) => slide.index === sourceIndex)
      ?.tables.find((item) => item.sourceIndex === table.sourceIndex)
    if (!baselineTable) return
    const restored: UiTable = {
      ...table,
      rowCount: baselineTable.rowCount,
      colCount: baselineTable.colCount,
      columnWidths: [...baselineTable.columnWidths],
      rowHeights: [...baselineTable.rowHeights],
      merges: baselineTable.merges.map((merge) => ({ ...merge })),
      cells: baselineTable.cells.map((cell) => ({
        ...cell,
        id: `${table.id}:${cell.row}:${cell.col}`,
        tableId: table.id,
        patchText: cell.text,
        patchStyle: cell.style,
      })),
    }
    setSlides((prev) =>
      prev.map((slide) =>
        slide.key === active.key
          ? {
              ...slide,
              tables: slide.tables.map((item) => (item.id === table.id ? restored : item)),
            }
          : slide,
      ),
    )
  }

  const setCellStyle = (cell: UiTableCell, patch: Partial<PptxTableCellStyle>) => {
    setCellStyleDrafts((prev) => ({
      ...prev,
      [cell.id]: { ...(prev[cell.id] ?? cell.style), ...patch },
    }))
  }

  const setTableDimension = (
    table: UiTable,
    dimension: 'columnWidth' | 'rowHeight',
    index: number,
    valueCm: number,
  ) => {
    if (!Number.isFinite(valueCm)) return
    const cm = Math.max(0.3, Math.min(50, valueCm))
    const emu = Math.round(cm * 360000)
    setSlides((prev) =>
      prev.map((slide) =>
        slide.key === active?.key
          ? {
              ...slide,
              tables: slide.tables.map((item) => {
                if (item.id !== table.id) return item
                if (dimension === 'columnWidth') {
                  if (index < 0 || index >= item.columnWidths.length) return item
                  const columnWidths = [...item.columnWidths]
                  columnWidths[index] = emu
                  return { ...item, columnWidths }
                }
                if (index < 0 || index >= item.rowHeights.length) return item
                const rowHeights = [...item.rowHeights]
                rowHeights[index] = emu
                return { ...item, rowHeights }
              }),
            }
          : slide,
      ),
    )
  }

  const applyTableOp = (table: UiTable, op: PptxTableStructureOp) => {
    if (!active) return
    if (table.merges.length > 0) {
      toast.error(t('tableMergedLocked'))
      return
    }
    if (op.kind === 'deleteRow' && table.rowCount <= 1) {
      toast.error(t('keepOneRow'))
      return
    }
    if (op.kind === 'deleteCol' && table.colCount <= 1) {
      toast.error(t('keepOneCol'))
      return
    }
    const selection = tableSelections[table.id] ?? { row: 0, col: 0 }
    const row = Math.max(0, Math.min(table.rowCount - 1, selection.row))
    const col = Math.max(0, Math.min(table.colCount - 1, selection.col))
    const index = op.index
    if (op.kind === 'insertRow' && (index < 0 || index > table.rowCount)) return
    if (op.kind === 'deleteRow' && (index < 0 || index >= table.rowCount)) return
    if (op.kind === 'insertCol' && (index < 0 || index > table.colCount)) return
    if (op.kind === 'deleteCol' && (index < 0 || index >= table.colCount)) return
    const cellByPos = new Map<string, UiTableCell>()
    for (const cell of table.cells) cellByPos.set(`${cell.row}:${cell.col}`, cell)
    const displayByCell = new Map<UiTableCell, string>()
    const styleByCell = new Map<UiTableCell, PptxTableCellStyle>()
    for (const cell of table.cells) {
      displayByCell.set(cell, drafts[cell.id] ?? cell.text)
      styleByCell.set(cell, cellStyleDrafts[cell.id] ?? cell.style)
    }
    const rows: (UiTableCell | null)[][] = Array.from({ length: table.rowCount }, (_, r) =>
      Array.from({ length: table.colCount }, (_, c) => cellByPos.get(`${r}:${c}`) ?? null),
    )
    if (op.kind === 'insertRow') {
      rows.splice(
        index,
        0,
        Array.from({ length: table.colCount }, () => null),
      )
    } else if (op.kind === 'deleteRow') {
      rows.splice(index, 1)
    } else if (op.kind === 'insertCol') {
      for (const rowCells of rows) rowCells.splice(index, 0, null)
    } else {
      for (const rowCells of rows) rowCells.splice(index, 1)
    }
    const rowCount = rows.length
    const colCount = rows[0]?.length ?? 0
    const displayByNewId = new Map<string, string>()
    const styleByNewId = new Map<string, PptxTableCellStyle>()
    const cells: UiTableCell[] = rows.flatMap((rowCells, r) =>
      rowCells.map((cell, c) => {
        if (cell) {
          const nextCell: UiTableCell = {
            ...cell,
            id: `${table.id}:${r}:${c}`,
            tableId: table.id,
            row: r,
            col: c,
            rowCount,
            colCount,
            name: t('cellName', { row: r + 1, col: c + 1 }),
          }
          const display = displayByCell.get(cell) ?? cell.patchText
          if (display !== nextCell.patchText) displayByNewId.set(nextCell.id, display)
          const cellStyle = styleByCell.get(cell) ?? cell.patchStyle
          if (!sameCellStyle(cellStyle, nextCell.patchStyle)) {
            styleByNewId.set(nextCell.id, cellStyle)
          }
          return nextCell
        }
        return {
          id: `${table.id}:${r}:${c}`,
          tableId: table.id,
          slideIndex: table.slideIndex,
          sourceIndex: table.sourceIndex,
          row: r,
          col: c,
          rowCount,
          colCount,
          name: t('cellName', { row: r + 1, col: c + 1 }),
          text: '',
          patchText: '',
          style: DEFAULT_TABLE_CELL_STYLE,
          patchStyle: DEFAULT_TABLE_CELL_STYLE,
        }
      }),
    )
    let columnWidths = [...table.columnWidths]
    let rowHeights = [...table.rowHeights]
    if (op.kind === 'insertRow') {
      const templateHeight =
        rowHeights[Math.max(0, Math.min(index - 1, rowHeights.length - 1))] ?? 1000000
      rowHeights.splice(index, 0, templateHeight)
    } else if (op.kind === 'deleteRow') {
      rowHeights.splice(index, 1)
    } else if (op.kind === 'insertCol') {
      const templateWidth =
        columnWidths[Math.max(0, Math.min(index - 1, columnWidths.length - 1))] ?? 2000000
      columnWidths.splice(index, 0, templateWidth)
    } else {
      columnWidths.splice(index, 1)
    }
    if (columnWidths.length !== colCount) {
      columnWidths = Array.from(
        { length: colCount },
        (_, i) => columnWidths[i] ?? Math.round(table.columnWidths[0] ?? 2000000),
      )
    }
    if (rowHeights.length !== rowCount) {
      rowHeights = Array.from(
        { length: rowCount },
        (_, i) => rowHeights[i] ?? Math.round(table.rowHeights[0] ?? 1000000),
      )
    }
    const nextTable: UiTable = {
      ...table,
      rowCount,
      colCount,
      columnWidths,
      rowHeights,
      cells,
    }
    setSlides((prev) =>
      prev.map((slide) =>
        slide.key === active.key
          ? {
              ...slide,
              tables: slide.tables.map((item) => (item.id === table.id ? nextTable : item)),
            }
          : slide,
      ),
    )
    setDrafts((prev) => {
      const next = { ...prev }
      for (const key of Object.keys(next)) {
        if (key.startsWith(`${table.id}:`)) delete next[key]
      }
      for (const [id, display] of displayByNewId) next[id] = display
      return next
    })
    setCellStyleDrafts((prev) => {
      const next = { ...prev }
      for (const key of Object.keys(next)) {
        if (key.startsWith(`${table.id}:`)) delete next[key]
      }
      for (const [id, cellStyle] of styleByNewId) next[id] = cellStyle
      return next
    })
    setTableOpsDrafts((prev) => ({
      ...prev,
      [table.id]: [...(prev[table.id] ?? []), op],
    }))
    setTableSelections((prev) => ({
      ...prev,
      [table.id]: {
        row: Math.min(row, rowCount - 1),
        col: Math.min(col, colCount - 1),
      },
    }))
  }

  const replaceTableMerges = (
    table: UiTable,
    merges: readonly PptxTableMerge[],
    clearedCells: readonly string[] = [],
  ) => {
    if (!active) return
    setSlides((prev) =>
      prev.map((slide) =>
        slide.key === active.key
          ? {
              ...slide,
              tables: slide.tables.map((item) =>
                item.id === table.id ? { ...item, merges: [...merges] } : item,
              ),
            }
          : slide,
      ),
    )
    if (clearedCells.length > 0) {
      setDrafts((prev) => {
        const next = { ...prev }
        for (const id of clearedCells) next[id] = ''
        return next
      })
    }
  }

  const mergeCellRight = (table: UiTable) => {
    if (!active) return
    const selection = tableSelections[table.id] ?? { row: 0, col: 0 }
    const row = Math.max(0, Math.min(table.rowCount - 1, selection.row))
    const col = Math.max(0, Math.min(table.colCount - 1, selection.col))
    const origin = table.merges.find((merge) => merge.row === row && merge.col === col)
    const rowSpan = origin?.rowSpan ?? 1
    const colSpan = origin?.colSpan ?? 1
    if (rowSpan !== 1) {
      toast.error(t('mergeRightRowSpanOnly'))
      return
    }
    const targetCol = col + colSpan
    if (targetCol >= table.colCount) {
      toast.error(t('mergeRightNoCell'))
      return
    }
    const blocked =
      table.merges.some(
        (merge) =>
          (merge.row === row && merge.col === targetCol) ||
          (targetCol >= merge.col &&
            targetCol < merge.col + merge.colSpan &&
            row >= merge.row &&
            row < merge.row + merge.rowSpan),
      ) || table.merges.some((merge) => merge.col === targetCol && merge.row === row)
    if (blocked) {
      toast.error(t('mergeRightBlocked'))
      return
    }
    const nextMerges = table.merges.filter((merge) => !(merge.row === row && merge.col === col))
    nextMerges.push({ row, col, rowSpan: 1, colSpan: colSpan + 1 })
    replaceTableMerges(table, nextMerges, [`${table.id}:${row}:${targetCol}`])
  }

  const mergeCellDown = (table: UiTable) => {
    if (!active) return
    const selection = tableSelections[table.id] ?? { row: 0, col: 0 }
    const row = Math.max(0, Math.min(table.rowCount - 1, selection.row))
    const col = Math.max(0, Math.min(table.colCount - 1, selection.col))
    const origin = table.merges.find((merge) => merge.row === row && merge.col === col)
    const rowSpan = origin?.rowSpan ?? 1
    const colSpan = origin?.colSpan ?? 1
    if (colSpan !== 1) {
      toast.error(t('mergeDownColSpanOnly'))
      return
    }
    const targetRow = row + rowSpan
    if (targetRow >= table.rowCount) {
      toast.error(t('mergeDownNoCell'))
      return
    }
    const blocked = table.merges.some(
      (merge) =>
        targetRow >= merge.row &&
        targetRow < merge.row + merge.rowSpan &&
        col >= merge.col &&
        col < merge.col + merge.colSpan,
    )
    if (blocked) {
      toast.error(t('mergeDownBlocked'))
      return
    }
    const nextMerges = table.merges.filter((merge) => !(merge.row === row && merge.col === col))
    nextMerges.push({ row, col, rowSpan: rowSpan + 1, colSpan: 1 })
    replaceTableMerges(table, nextMerges, [`${table.id}:${targetRow}:${col}`])
  }

  const splitTableCell = (table: UiTable) => {
    if (!active) return
    const selection = tableSelections[table.id] ?? { row: 0, col: 0 }
    const row = Math.max(0, Math.min(table.rowCount - 1, selection.row))
    const col = Math.max(0, Math.min(table.colCount - 1, selection.col))
    const origin = table.merges.find((merge) => merge.row === row && merge.col === col)
    if (!origin) return
    replaceTableMerges(
      table,
      table.merges.filter((merge) => !(merge.row === row && merge.col === col)),
    )
  }

  const setImageBox = (image: UiImage, field: keyof PptxTextBoxGeometry, percentValue: number) => {
    if (!Number.isFinite(percentValue)) return
    const min = field === 'w' || field === 'h' ? 1 : 0
    const percent = Math.min(100, Math.max(min, percentValue))
    const base = imageBoxDrafts[image.id] ?? image.box
    const next: PptxTextBoxGeometry = { ...base, [field]: Math.round(percent) / 100 }
    if (
      aspectLockedImages[image.id] &&
      (field === 'w' || field === 'h') &&
      base.w > 0 &&
      base.h > 0
    ) {
      const ratio = base.w / base.h
      if (field === 'w') next.h = Math.min(1, Math.max(0.01, next.w / ratio))
      else next.w = Math.min(1, Math.max(0.01, next.h * ratio))
    }
    setImageBoxDrafts((prev) => ({
      ...prev,
      [image.id]: next,
    }))
  }

  const imageStateOf = (image: UiImage): ImageDraftState =>
    imageDraftStates[image.id] ?? imageDraftBase(image)

  const patchImageDraft = (image: UiImage, patch: Partial<ImageDraftState>) => {
    setImageDraftStates((prev) => ({
      ...prev,
      [image.id]: { ...(prev[image.id] ?? imageDraftBase(image)), ...patch },
    }))
  }

  const setImageRotation = (image: UiImage, value: number) => {
    if (!Number.isFinite(value)) return
    const rotation = Math.round(Math.min(360, Math.max(-360, value)) * 100) / 100
    patchImageDraft(image, { rotation })
  }

  const setImageCropSide = (image: UiImage, side: keyof PptxImageCrop, percentValue: number) => {
    if (!Number.isFinite(percentValue)) return
    const crop = imageStateOf(image).crop
    const opposite =
      side === 'left' ? 'right' : side === 'right' ? 'left' : side === 'top' ? 'bottom' : 'top'
    const max = Math.max(0, 98 - Math.round(crop[opposite] * 100))
    const percent = Math.min(max, Math.max(0, Math.round(percentValue)))
    patchImageDraft(image, { crop: { ...crop, [side]: percent / 100 } })
  }

  const resetImage = (image: UiImage) => {
    setImageDrafts((prev) => {
      const next = { ...prev }
      delete next[image.id]
      return next
    })
    setImageBoxDrafts((prev) => {
      const next = { ...prev }
      delete next[image.id]
      return next
    })
    setImageDraftStates((prev) => {
      const next = { ...prev }
      delete next[image.id]
      return next
    })
  }

  const deleteImage = (image: UiImage) => {
    if (!active) return
    const slideKey = active.key
    setSlides((prev) =>
      prev.map((slide) =>
        slide.key === slideKey
          ? { ...slide, images: slide.images.filter((item) => item.id !== image.id) }
          : slide,
      ),
    )
    setImageDrafts((prev) => {
      const next = { ...prev }
      delete next[image.id]
      return next
    })
    setImageBoxDrafts((prev) => {
      const next = { ...prev }
      delete next[image.id]
      return next
    })
    setImageDraftStates((prev) => {
      const next = { ...prev }
      delete next[image.id]
      return next
    })
  }

  const duplicateImage = (image: UiImage) => {
    if (!active) return
    const currentSrc = imageDrafts[image.id] ?? image.src
    const state = imageStateOf(image)
    const baseBox = imageBoxDrafts[image.id] ?? image.box
    const usedNames = new Set(active.images.map((item) => item.name))
    let copyName = t('duplicateBlockName', { name: image.name })
    let ordinal = 2
    while (usedNames.has(copyName)) {
      copyName = t('duplicateBlockNameOrdinal', { name: image.name, index: ordinal })
      ordinal += 1
    }
    const sourceIndex = nextImageSource.current++
    const box: PptxTextBoxGeometry = {
      ...baseBox,
      x: Math.min(Math.max(0, 1 - baseBox.w), baseBox.x + 0.03),
      y: Math.min(Math.max(0, 1 - baseBox.h), baseBox.y + 0.03),
    }
    const link = state.hyperlink.trim()
    const copy: UiImage = {
      id: `${active.key}:image:${sourceIndex}`,
      slideIndex: activeNumber,
      sourceIndex,
      name: copyName,
      src: currentSrc,
      box,
      rotation: state.rotation,
      crop: { ...state.crop },
      patchSrc: currentSrc,
      ...(link ? { hyperlink: link } : {}),
      added: true,
    }
    setSlides((prev) =>
      prev.map((slide) =>
        slide.key === active.key ? { ...slide, images: [...slide.images, copy] } : slide,
      ),
    )
  }

  const chooseAddImage = () => {
    if (!active) return
    imageInputTarget.current = null
    imageInputRef.current?.click()
  }

  const shapeStateOf = (shape: UiShape): ShapeDraftState =>
    shapeDrafts[shape.id] ?? shapeDraftBase(shape)

  const patchShapeDraft = (shape: UiShape, patch: Partial<ShapeDraftState>) => {
    setShapeDrafts((prev) => ({
      ...prev,
      [shape.id]: { ...(prev[shape.id] ?? shapeDraftBase(shape)), ...patch },
    }))
  }

  const setShapeBox = (shape: UiShape, field: keyof PptxTextBoxGeometry, percentValue: number) => {
    if (!Number.isFinite(percentValue)) return
    const min = field === 'w' || field === 'h' ? 1 : 0
    const percent = Math.min(100, Math.max(min, percentValue))
    const base = shapeStateOf(shape).box
    const next: PptxTextBoxGeometry = { ...base, [field]: Math.round(percent) / 100 }
    if (
      aspectLockedShapes[shape.id] &&
      (field === 'w' || field === 'h') &&
      base.w > 0 &&
      base.h > 0
    ) {
      const ratio = base.w / base.h
      if (field === 'w') next.h = Math.min(1, Math.max(0.01, next.w / ratio))
      else next.w = Math.min(1, Math.max(0.01, next.h * ratio))
    }
    patchShapeDraft(shape, { box: next })
  }

  const resetShape = (shape: UiShape) => {
    setShapeDrafts((prev) => {
      const next = { ...prev }
      delete next[shape.id]
      return next
    })
  }

  const deleteShape = (shape: UiShape) => {
    if (!active) return
    const slideKey = active.key
    setSlides((prev) =>
      prev.map((slide) =>
        slide.key === slideKey
          ? { ...slide, shapes: slide.shapes.filter((item) => item.id !== shape.id) }
          : slide,
      ),
    )
    setShapeDrafts((prev) => {
      const next = { ...prev }
      delete next[shape.id]
      return next
    })
  }

  const duplicateShape = (shape: UiShape) => {
    if (!active) return
    const state = shapeStateOf(shape)
    const usedNames = new Set(active.shapes.map((item) => item.name))
    let copyName = t('duplicateBlockName', { name: shape.name })
    let ordinal = 2
    while (usedNames.has(copyName)) {
      copyName = t('duplicateBlockNameOrdinal', { name: shape.name, index: ordinal })
      ordinal += 1
    }
    const sourceIndex = nextShapeSource.current++
    const box = state.box
    const nextBox: PptxTextBoxGeometry = {
      ...box,
      x: Math.min(Math.max(0, 1 - box.w), box.x + 0.03),
      y: Math.min(Math.max(0, 1 - box.h), box.y + 0.03),
    }
    const copy: UiShape = {
      id: `${active.key}:shape:${sourceIndex}`,
      slideIndex: activeNumber,
      sourceIndex,
      name: copyName,
      preset: state.preset,
      fill: state.fill || null,
      fillGradient: state.fillGradient,
      line: state.line || null,
      lineWidth: state.lineWidth,
      lineDash: state.lineDash,
      ...(state.lineHead ? { lineHead: state.lineHead } : {}),
      ...(state.lineTail ? { lineTail: state.lineTail } : {}),
      shadow: state.shadow,
      rotation: state.rotation,
      opacity: state.opacity,
      flipH: state.flipH,
      flipV: state.flipV,
      ...(state.hyperlink ? { hyperlink: state.hyperlink } : {}),
      box: nextBox,
      added: true,
    }
    setSlides((prev) =>
      prev.map((slide) =>
        slide.key === active.key ? { ...slide, shapes: [...slide.shapes, copy] } : slide,
      ),
    )
  }

  const addShape = () => {
    if (!active) return
    const usedNames = new Set(active.shapes.map((shape) => shape.name))
    let ordinal = 1
    while (usedNames.has(t('shapeName', { ordinal }))) ordinal += 1
    const sourceIndex = nextShapeSource.current++
    const addedCount = active.shapes.filter((shape) => shape.added).length
    const offset = (addedCount % 4) * 0.03
    const shape: UiShape = {
      id: `${active.key}:shape:${sourceIndex}`,
      slideIndex: activeNumber,
      sourceIndex,
      name: t('shapeName', { ordinal }),
      preset: 'rect',
      fill: '#E5E7EB',
      fillGradient: null,
      line: '#4B5563',
      lineWidth: 2,
      lineDash: 'solid',
      shadow: false,
      rotation: 0,
      opacity: 100,
      box: { x: 0.32 + offset, y: 0.3 + offset, w: 0.28, h: 0.18 },
      added: true,
    }
    setSlides((prev) =>
      prev.map((slide) =>
        slide.key === active.key ? { ...slide, shapes: [...slide.shapes, shape] } : slide,
      ),
    )
  }

  const addTable = () => {
    if (!active) return
    const usedNames = new Set(active.tables.map((table) => table.name))
    let ordinal = 1
    while (usedNames.has(t('tableName', { ordinal }))) ordinal += 1
    const sourceIndex = nextTableSource.current++
    const rowCount = 3
    const colCount = 3
    const tableKey = `${active.key}:table:${sourceIndex}`
    const name = t('tableName', { ordinal })
    const columnWidths = Array.from({ length: colCount }, () => 2000000)
    const rowHeights = Array.from({ length: rowCount }, () => 500000)
    const cells: UiTableCell[] = []
    for (let row = 0; row < rowCount; row += 1) {
      for (let col = 0; col < colCount; col += 1) {
        const style = { ...DEFAULT_TABLE_CELL_STYLE }
        cells.push({
          id: `${tableKey}:${row}:${col}`,
          tableId: tableKey,
          slideIndex: activeNumber,
          sourceIndex,
          row,
          col,
          rowCount,
          colCount,
          name: t('cellIndexName', { row: row + 1, col: col + 1 }),
          text: '',
          style,
          patchText: '',
          patchStyle: style,
        })
      }
    }
    const table: UiTable = {
      id: tableKey,
      slideIndex: activeNumber,
      sourceIndex,
      name,
      rowCount,
      colCount,
      columnWidths,
      rowHeights,
      merges: [],
      sourceColumnWidths: [...columnWidths],
      sourceRowHeights: [...rowHeights],
      sourceMerges: [],
      isNew: true,
      cells,
    }
    setSlides((prev) =>
      prev.map((slide) =>
        slide.key === active.key ? { ...slide, tables: [...slide.tables, table] } : slide,
      ),
    )
    setTableSelections((prev) => ({ ...prev, [table.id]: { row: 0, col: 0 } }))
  }

  const duplicateTable = (table: UiTable) => {
    if (!active) return
    const usedNames = new Set(active.tables.map((item) => item.name))
    let copyName = t('duplicateBlockName', { name: table.name })
    let ordinal = 2
    while (usedNames.has(copyName)) {
      copyName = t('duplicateBlockNameOrdinal', { name: table.name, index: ordinal })
      ordinal += 1
    }
    const sourceIndex = nextTableSource.current++
    const tableKey = `${active.key}:table:${sourceIndex}`
    const link = (tableLinkDrafts[table.id] ?? table.hyperlink ?? '').trim()
    const cells: UiTableCell[] = table.cells.map((cell) => {
      const text = drafts[cell.id] ?? cell.text
      const style = cellStyleDrafts[cell.id] ?? cell.style
      return {
        ...cell,
        id: `${tableKey}:${cell.row}:${cell.col}`,
        tableId: tableKey,
        slideIndex: activeNumber,
        sourceIndex,
        text,
        patchText: text,
        style,
        patchStyle: style,
      }
    })
    const copy: UiTable = {
      id: tableKey,
      slideIndex: activeNumber,
      sourceIndex,
      name: copyName,
      rowCount: table.rowCount,
      colCount: table.colCount,
      columnWidths: [...table.columnWidths],
      rowHeights: [...table.rowHeights],
      merges: table.merges.map((merge) => ({ ...merge })),
      sourceColumnWidths: [...table.columnWidths],
      sourceRowHeights: [...table.rowHeights],
      sourceMerges: table.merges.map((merge) => ({ ...merge })),
      cells,
      ...(link ? { hyperlink: link } : {}),
      isNew: true,
    }
    setSlides((prev) =>
      prev.map((slide) =>
        slide.key === active.key ? { ...slide, tables: [...slide.tables, copy] } : slide,
      ),
    )
    setTableSelections((prev) => ({ ...prev, [copy.id]: { row: 0, col: 0 } }))
  }

  const alignShape = (
    shape: UiShape,
    target: 'left' | 'center' | 'right' | 'top' | 'middle' | 'bottom',
  ) => {
    const box = shapeStateOf(shape).box
    const next: PptxTextBoxGeometry = { ...box }
    if (target === 'left') next.x = 0
    if (target === 'center') next.x = Math.max(0, Math.round(((1 - box.w) / 2) * 10000) / 10000)
    if (target === 'right') next.x = Math.max(0, Math.round((1 - box.w) * 10000) / 10000)
    if (target === 'top') next.y = 0
    if (target === 'middle') next.y = Math.max(0, Math.round(((1 - box.h) / 2) * 10000) / 10000)
    if (target === 'bottom') next.y = Math.max(0, Math.round((1 - box.h) * 10000) / 10000)
    patchShapeDraft(shape, { box: next })
  }

  const toggleGroupSelect = (slideKey: string, sourceIndex: number) => {
    setGroupSelectDrafts((prev) => {
      const list = [...(prev[slideKey] ?? [])]
      const at = list.indexOf(sourceIndex)
      if (at >= 0) list.splice(at, 1)
      else list.push(sourceIndex)
      const next = { ...prev }
      if (list.length > 0) next[slideKey] = list
      else delete next[slideKey]
      return next
    })
  }

  const clearGroupSelection = (slideKey: string) => {
    setGroupSelectDrafts((prev) => {
      if (!(slideKey in prev)) return prev
      const next = { ...prev }
      delete next[slideKey]
      return next
    })
  }

  const addGroupOp = (slideKey: string, op: PptxShapeGroupOp) => {
    setGroupOpsDrafts((prev) => ({ ...prev, [slideKey]: [...(prev[slideKey] ?? []), op] }))
    clearGroupSelection(slideKey)
  }

  const undoGroupOp = (slideKey: string) => {
    setGroupOpsDrafts((prev) => {
      const list = prev[slideKey] ?? []
      if (list.length === 0) return prev
      const next = { ...prev }
      if (list.length <= 1) delete next[slideKey]
      else next[slideKey] = list.slice(0, -1)
      return next
    })
  }

  const alignShapes = (mode: 'left' | 'centerH' | 'right' | 'top' | 'middleV' | 'bottom') => {
    if (!active || active.shapes.length < 2) return
    const states = active.shapes.map((shape) => ({ shape, base: shapeStateOf(shape) }))
    const minX = Math.min(...states.map((item) => item.base.box.x))
    const maxX = Math.max(...states.map((item) => item.base.box.x + item.base.box.w))
    const minY = Math.min(...states.map((item) => item.base.box.y))
    const maxY = Math.max(...states.map((item) => item.base.box.y + item.base.box.h))
    const round = (value: number) => Math.round(value * 10000) / 10000
    const updates: Record<string, ShapeDraftState> = {}
    for (const item of states) {
      const box = item.base.box
      const nextBox =
        mode === 'left'
          ? { ...box, x: minX }
          : mode === 'centerH'
            ? { ...box, x: round((minX + maxX) / 2 - box.w / 2) }
            : mode === 'right'
              ? { ...box, x: round(maxX - box.w) }
              : mode === 'top'
                ? { ...box, y: minY }
                : mode === 'middleV'
                  ? { ...box, y: round((minY + maxY) / 2 - box.h / 2) }
                  : { ...box, y: round(maxY - box.h) }
      if (sameBox(nextBox, box)) continue
      updates[item.shape.id] = { ...item.base, box: nextBox }
    }
    if (Object.keys(updates).length === 0) return
    setShapeDrafts((prev) => ({ ...prev, ...updates }))
  }

  const distributeShapes = (axis: 'horizontal' | 'vertical') => {
    if (!active || active.shapes.length < 3) return
    const states = active.shapes.map((shape) => ({ shape, base: shapeStateOf(shape) }))
    const sorted = [...states].sort((a, b) =>
      axis === 'horizontal' ? a.base.box.x - b.base.box.x : a.base.box.y - b.base.box.y,
    )
    const start = axis === 'horizontal' ? sorted[0]!.base.box.x : sorted[0]!.base.box.y
    const last = sorted[sorted.length - 1]!.base.box
    const end = axis === 'horizontal' ? last.x + last.w : last.y + last.h
    const total = sorted.reduce(
      (sum, item) => sum + (axis === 'horizontal' ? item.base.box.w : item.base.box.h),
      0,
    )
    const gap = (end - start - total) / (sorted.length - 1)
    let cursor = start
    const updates: Record<string, ShapeDraftState> = {}
    for (const item of sorted) {
      const size = axis === 'horizontal' ? item.base.box.w : item.base.box.h
      const position = Math.max(0, Math.round(cursor * 10000) / 10000)
      updates[item.shape.id] = {
        ...item.base,
        box:
          axis === 'horizontal'
            ? { ...item.base.box, x: position }
            : { ...item.base.box, y: position },
      }
      cursor += size + gap
    }
    setShapeDrafts((prev) => ({ ...prev, ...updates }))
  }

  const chooseReplaceImage = (image: UiImage) => {
    imageInputTarget.current = image.id
    imageInputRef.current?.click()
  }

  const handleImageInputChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const input = event.currentTarget
    const file = input.files?.[0]
    const targetId = imageInputTarget.current
    imageInputTarget.current = null
    input.value = ''
    if (!file || !active) return
    const slideKey = active.key
    const slideIndex = activeNumber
    const targetImage = targetId ? active.images.find((item) => item.id === targetId) : null
    const dataUrl = await readImageFileAsDataUrl(file)
    if (!dataUrl) {
      toast.error(t('imagePickError'))
      return
    }
    if (targetId) {
      if (targetImage?.added) {
        setSlides((prev) =>
          prev.map((slide) =>
            slide.key === slideKey
              ? {
                  ...slide,
                  images: slide.images.map((item) =>
                    item.id === targetId ? { ...item, src: dataUrl, patchSrc: dataUrl } : item,
                  ),
                }
              : slide,
          ),
        )
      } else if (targetImage) {
        setImageDrafts((prev) => ({ ...prev, [targetId]: dataUrl }))
      }
      return
    }
    const usedNames = new Set(active.images.map((image) => image.name))
    let ordinal = 1
    while (usedNames.has(t('imageName', { index: ordinal }))) ordinal += 1
    const sourceIndex = nextImageSource.current++
    const box = defaultPptxImageBox(dataUrl, seed?.cx ?? 12192000, seed?.cy ?? 6858000)
    const image: UiImage = {
      id: `${slideKey}:image:${sourceIndex}`,
      slideIndex: slideIndex || 1,
      sourceIndex,
      name: t('imageName', { index: ordinal }),
      src: dataUrl,
      box,
      rotation: 0,
      crop: { left: 0, top: 0, right: 0, bottom: 0 },
      patchSrc: dataUrl,
      added: true,
    }
    setSlides((prev) =>
      prev.map((slide) =>
        slide.key === slideKey ? { ...slide, images: [...slide.images, image] } : slide,
      ),
    )
  }

  const addTextBox = () => {
    if (!active) return
    const usedNames = new Set(active.blocks.map((block) => block.name))
    let ordinal = 1
    while (usedNames.has(t('textBoxName', { index: ordinal }))) ordinal += 1
    const sourceIndex = nextBlockSource.current++
    const addedCount = active.blocks.filter((block) => block.added).length
    const block: UiTextBlock = {
      id: `${active.key}:added:${sourceIndex}`,
      slideIndex: activeNumber,
      sourceIndex,
      name: t('textBoxName', { index: ordinal }),
      text: t('newTextBox'),
      paragraphCount: 1,
      style: BLANK_BODY_STYLE,
      box: defaultAddedTextBoxBox(addedCount, addedCount + 1),
      patchText: '',
      patchStyle: BLANK_BODY_STYLE,
      added: true,
    }
    setSlides((prev) =>
      prev.map((slide) =>
        slide.key === active.key ? { ...slide, blocks: [...slide.blocks, block] } : slide,
      ),
    )
  }

  const duplicateBlock = (block: UiTextBlock) => {
    if (!active) return
    const usedNames = new Set(active.blocks.map((item) => item.name))
    let copyName = t('duplicateBlockName', { name: block.name })
    let ordinal = 2
    while (usedNames.has(copyName)) {
      copyName = t('duplicateBlockNameOrdinal', { name: block.name, index: ordinal })
      ordinal += 1
    }
    const sourceIndex = nextBlockSource.current++
    const baseBox = boxDrafts[block.id] ?? displayBoxOf(block, active)
    const shift = 0.03
    const box: PptxTextBoxGeometry = {
      x: Math.min(1 - baseBox.w, Math.max(0, Math.round((baseBox.x + shift) * 10000) / 10000)),
      y: Math.min(1 - baseBox.h, Math.max(0, Math.round((baseBox.y + shift) * 10000) / 10000)),
      w: baseBox.w,
      h: baseBox.h,
    }
    const copy: UiTextBlock = {
      id: `${active.key}:added:${sourceIndex}`,
      slideIndex: activeNumber,
      sourceIndex,
      name: copyName,
      text: drafts[block.id] ?? block.text,
      paragraphCount: block.paragraphCount,
      style: styleDrafts[block.id] ?? block.style,
      box,
      patchText: '',
      patchStyle: BLANK_BODY_STYLE,
      added: true,
    }
    const link = (blockLinkDrafts[block.id] ?? block.hyperlink ?? '').trim()
    setSlides((prev) =>
      prev.map((slide) =>
        slide.key === active.key ? { ...slide, blocks: [...slide.blocks, copy] } : slide,
      ),
    )
    setBoxDrafts((prev) => ({ ...prev, [copy.id]: box }))
    if (link) setBlockLinkDrafts((prev) => ({ ...prev, [copy.id]: link }))
  }

  const deleteBlock = (block: UiTextBlock) => {
    if (!active) return
    if (active.blank && !block.added) {
      toast.error(t('blankSlideLocked'))
      return
    }
    setSlides((prev) =>
      prev.map((slide) =>
        slide.key === active.key
          ? { ...slide, blocks: slide.blocks.filter((item) => item.id !== block.id) }
          : slide,
      ),
    )
    setDrafts((prev) => {
      const next = { ...prev }
      delete next[block.id]
      return next
    })
    setStyleDrafts((prev) => {
      const next = { ...prev }
      delete next[block.id]
      return next
    })
    setBoxDrafts((prev) => {
      const next = { ...prev }
      delete next[block.id]
      return next
    })
    setBlockLinkDrafts((prev) => {
      if (!(block.id in prev)) return prev
      const next = { ...prev }
      delete next[block.id]
      return next
    })
  }

  const insertAfterActive = (nextSlide: UiSlide) => {
    setSlides((prev) => {
      const index = active ? prev.findIndex((slide) => slide.key === active.key) : prev.length - 1
      const next = [...prev]
      next.splice(index + 1, 0, nextSlide)
      return next
    })
    setActiveSlideKey(nextSlide.key)
  }

  const addBlankSlide = () => {
    const key = `new-${slideKeySession.current}-${nextSlideKey.current++}`
    const nextSlide: UiSlide = {
      key,
      blank: true,
      title: t('newSlideTitle'),
      notes: null,
      background: null,
      effectiveBackground: '#FFFFFF',
      transition: null,
      hidden: false,
      otherShapeCount: 0,
      blocks: [
        {
          id: `${key}:0`,
          slideIndex: activeNumber,
          sourceIndex: 0,
          name: t('titlePlaceholderName'),
          text: t('newSlideTitle'),
          paragraphCount: 1,
          style: BLANK_TITLE_STYLE,
          box: { x: 0.07, y: 0.08, w: 0.86, h: 0.18 },
          patchText: '',
          patchStyle: BLANK_TITLE_STYLE,
        },
        {
          id: `${key}:1`,
          slideIndex: activeNumber,
          sourceIndex: 1,
          name: t('bodyPlaceholderName'),
          text: '',
          paragraphCount: 1,
          style: BLANK_BODY_STYLE,
          box: { x: 0.07, y: 0.32, w: 0.86, h: 0.55 },
          patchText: '',
          patchStyle: BLANK_BODY_STYLE,
        },
      ],
      tables: [],
      images: [],
      charts: [],
      shapes: [],
    }
    insertAfterActive(nextSlide)
  }

  /**
   * 把 AI 大纲插入为空白幻灯片：复用 addBlankSlide 的块结构与现有空白页写回方案，
   * 插入后立即选中第一张生成页，用户可继续编辑文字、样式与顺序。
   */
  const insertAiOutlineSlides = (outline: PptxAiOutlineSlide[], position: 'after' | 'end') => {
    if (!active || outline.length === 0) return
    const specs = buildAiOutlineBlankSlides(outline, {
      sessionId: slideKeySession.current,
      startKey: nextSlideKey.current,
    })
    if (specs.length === 0) return
    nextSlideKey.current += specs.length
    const slideIndex = activeNumber || 1
    const newSlides: UiSlide[] = specs.map((spec) => ({
      key: spec.key,
      blank: true,
      title: spec.title,
      notes: null,
      background: null,
      effectiveBackground: '#FFFFFF',
      transition: null,
      hidden: false,
      otherShapeCount: 0,
      blocks: [
        {
          id: `${spec.key}:0`,
          slideIndex,
          sourceIndex: 0,
          name: t('titlePlaceholderName'),
          text: spec.title,
          paragraphCount: 1,
          style: BLANK_TITLE_STYLE,
          box: { x: 0.07, y: 0.08, w: 0.86, h: 0.18 },
          patchText: '',
          patchStyle: BLANK_TITLE_STYLE,
        },
        {
          id: `${spec.key}:1`,
          slideIndex,
          sourceIndex: 1,
          name: t('bodyPlaceholderName'),
          text: spec.body,
          paragraphCount: spec.lineCount,
          style: BLANK_BODY_STYLE,
          box: { x: 0.07, y: 0.32, w: 0.86, h: 0.55 },
          patchText: '',
          patchStyle: BLANK_BODY_STYLE,
        },
      ],
      tables: [],
      images: [],
      charts: [],
      shapes: [],
    }))
    const activeKey = active.key
    setSlides((prev) => {
      if (position === 'end') return [...prev, ...newSlides]
      const index = prev.findIndex((slide) => slide.key === activeKey)
      const next = [...prev]
      next.splice(index >= 0 ? index + 1 : prev.length, 0, ...newSlides)
      return next
    })
    setActiveSlideKey(newSlides[0]!.key)
    setAiPanelOpen(false)
    setRewriteOpen(false)
    setSpeakerNotesOpen(false)
    setBeautifyOpen(false)
    toast.success(t('aiSlidesInsertedToast', { count: newSlides.length }))
  }

  const duplicateSlide = () => {
    if (!active) return
    const key = `copy-${slideKeySession.current}-${nextSlideKey.current++}`
    const blankCopy = active.blank
    const currentNotes = notesDrafts[active.key] ?? active.notes ?? ''
    const copiedBoxDrafts: Record<string, PptxTextBoxGeometry> = {}
    const copiedBlockLinkDrafts: Record<string, string> = {}
    const copiedImageBoxDrafts: Record<string, PptxTextBoxGeometry> = {}
    const copiedImageDraftStates: Record<string, ImageDraftState> = {}
    const copyBlocks: UiTextBlock[] = active.blocks.map((block) => {
      const currentText = drafts[block.id] ?? block.text
      const currentStyle = styleDrafts[block.id] ?? block.style
      const newId = `${key}:${block.sourceIndex}`
      const currentBox = boxDrafts[block.id]
      if (currentBox) copiedBoxDrafts[newId] = currentBox
      const currentLink = blockLinkDrafts[block.id]
      if (currentLink !== undefined && currentLink.trim() !== (block.hyperlink ?? '')) {
        copiedBlockLinkDrafts[newId] = currentLink
      }
      return {
        ...block,
        id: newId,
        text: currentText,
        style: currentStyle,
        patchText: blankCopy ? currentText : block.patchText,
        patchStyle: blankCopy ? currentStyle : block.patchStyle,
      }
    })
    const copyTables: UiTable[] = active.tables.map((table) => {
      const tableKey = `${key}:${table.sourceIndex}`
      return {
        ...table,
        id: tableKey,
        columnWidths: [...table.columnWidths],
        rowHeights: [...table.rowHeights],
        sourceColumnWidths: [...table.sourceColumnWidths],
        sourceRowHeights: [...table.sourceRowHeights],
        merges: table.merges.map((merge) => ({ ...merge })),
        sourceMerges: table.sourceMerges.map((merge) => ({ ...merge })),
        cells: table.cells.map((cell) => {
          const currentText = drafts[cell.id] ?? cell.text
          const currentStyle = cellStyleDrafts[cell.id] ?? cell.style
          return {
            ...cell,
            id: `${tableKey}:${cell.row}:${cell.col}`,
            tableId: tableKey,
            text: currentText,
            style: currentStyle,
            patchText: blankCopy ? currentText : cell.patchText,
            patchStyle: blankCopy ? currentStyle : cell.patchStyle,
          }
        }),
      }
    })
    const copyImages: UiImage[] = active.images.map((image) => {
      const currentSrc = imageDrafts[image.id] ?? image.src
      const imageId = `${key}:image:${image.sourceIndex}`
      const currentBox = imageBoxDrafts[image.id]
      if (currentBox) copiedImageBoxDrafts[imageId] = currentBox
      const currentDraftState = imageDraftStates[image.id]
      if (currentDraftState) {
        copiedImageDraftStates[imageId] = {
          ...currentDraftState,
          crop: { ...currentDraftState.crop },
        }
      }
      return {
        ...image,
        id: imageId,
        src: currentSrc,
        patchSrc: image.added || blankCopy ? currentSrc : image.patchSrc,
      }
    })
    const copiedShapeDrafts: Record<string, ShapeDraftState> = {}
    const copyShapes: UiShape[] = active.shapes.map((shape) => {
      const shapeId = `${key}:shape:${shape.sourceIndex}`
      const currentDraft = shapeDrafts[shape.id]
      if (currentDraft)
        copiedShapeDrafts[shapeId] = { ...currentDraft, box: { ...currentDraft.box } }
      return { ...shape, id: shapeId }
    })
    const nextSlide: UiSlide = {
      key,
      blank: blankCopy,
      ...(blankCopy ? {} : { copyOfIndex: active.copyOfIndex ?? active.originIndex }),
      title: active.title,
      blocks: copyBlocks,
      tables: copyTables,
      images: copyImages,
      charts: [],
      shapes: copyShapes,
      notes: null,
      background: blankCopy ? null : active.background,
      effectiveBackground: active.effectiveBackground,
      transition: active.transition,
      hidden: active.hidden,
      otherShapeCount: active.otherShapeCount,
    }
    const copiedTableOps: Record<string, PptxTableStructureOp[]> = {}
    const copiedTableLinkDrafts: Record<string, string> = {}
    for (const table of active.tables) {
      const ops = tableOpsDrafts[table.id]
      if (ops?.length) {
        copiedTableOps[`${key}:${table.sourceIndex}`] = ops.map((op) => ({ ...op }))
      }
      const linkDraft = tableLinkDrafts[table.id]
      if (linkDraft !== undefined && linkDraft.trim() !== (table.hyperlink ?? '')) {
        copiedTableLinkDrafts[`${key}:${table.sourceIndex}`] = linkDraft
      }
    }
    setBoxDrafts((prev) => ({ ...prev, ...copiedBoxDrafts }))
    setBlockLinkDrafts((prev) => ({ ...prev, ...copiedBlockLinkDrafts }))
    setTableOpsDrafts((prev) => ({ ...prev, ...copiedTableOps }))
    setTableLinkDrafts((prev) => ({ ...prev, ...copiedTableLinkDrafts }))
    setImageBoxDrafts((prev) => ({ ...prev, ...copiedImageBoxDrafts }))
    setImageDraftStates((prev) => ({ ...prev, ...copiedImageDraftStates }))
    setShapeDrafts((prev) => ({ ...prev, ...copiedShapeDrafts }))
    if (currentNotes.length > 0) {
      setNotesDrafts((prev) => ({ ...prev, [key]: currentNotes }))
    }
    if (backgroundDrafts[active.key] !== undefined) {
      setBackgroundDrafts((prev) => ({ ...prev, [key]: backgroundDrafts[active.key] ?? null }))
    }
    if (transitionDrafts[active.key] !== undefined) {
      setTransitionDrafts((prev) => ({ ...prev, [key]: transitionDrafts[active.key] ?? null }))
    }
    const copiedHidden = hiddenDrafts[active.key]
    if (copiedHidden !== undefined) {
      setHiddenDrafts((prev) => ({ ...prev, [key]: copiedHidden }))
    }
    insertAfterActive(nextSlide)
  }

  const applyDeleteSlide = () => {
    if (!active) return
    if (slides.length <= 1) {
      toast.error(t('keepOneSlide'))
      return
    }
    const index = slides.findIndex((slide) => slide.key === active.key)
    const neighbor = slides[index + 1] ?? slides[index - 1] ?? null
    setSlides((prev) => prev.filter((slide) => slide.key !== active.key))
    setDrafts((prev) => {
      const next = { ...prev }
      for (const block of active.blocks) delete next[block.id]
      for (const table of active.tables) {
        for (const cell of table.cells) delete next[cell.id]
      }
      return next
    })
    setStyleDrafts((prev) => {
      const next = { ...prev }
      for (const block of active.blocks) delete next[block.id]
      return next
    })
    setBoxDrafts((prev) => {
      const next = { ...prev }
      for (const block of active.blocks) delete next[block.id]
      return next
    })
    setBlockLinkDrafts((prev) => {
      const next = { ...prev }
      for (const block of active.blocks) delete next[block.id]
      return next
    })
    setImageDrafts((prev) => {
      const next = { ...prev }
      for (const image of active.images) delete next[image.id]
      return next
    })
    setImageBoxDrafts((prev) => {
      const next = { ...prev }
      for (const image of active.images) delete next[image.id]
      return next
    })
    setShapeDrafts((prev) => {
      const next = { ...prev }
      for (const shape of active.shapes) delete next[shape.id]
      return next
    })
    setNotesDrafts((prev) => {
      const next = { ...prev }
      delete next[active.key]
      return next
    })
    setBackgroundDrafts((prev) => {
      const next = { ...prev }
      delete next[active.key]
      return next
    })
    setTransitionDrafts((prev) => {
      const next = { ...prev }
      delete next[active.key]
      return next
    })
    setHiddenDrafts((prev) => {
      const next = { ...prev }
      delete next[active.key]
      return next
    })
    if (neighbor) setActiveSlideKey(neighbor.key)
  }

  const deleteSlide = () => {
    if (!active) return
    if (slides.length <= 1) {
      applyDeleteSlide()
      return
    }
    void confirmDialog({
      title: t('deleteSlideConfirmTitle'),
      description: t('deleteSlideConfirmDescription'),
      confirmText: t('deleteSlideConfirmConfirm'),
      variant: 'danger',
    }).then((ok) => {
      if (ok) applyDeleteSlide()
    })
  }

  const moveSlide = (direction: -1 | 1) => {
    if (!active) return
    const index = slides.findIndex((slide) => slide.key === active.key)
    const target = index + direction
    if (index < 0 || target < 0 || target >= slides.length) return
    setSlides((prev) => {
      const next = [...prev]
      const [item] = next.splice(index, 1)
      if (item) next.splice(target, 0, item)
      return next
    })
  }

  const save = async (): Promise<boolean> => {
    if (!originalBytes || !seed || saving) return false
    let totalEdits = 0
    let editsPayload: Parameters<typeof patchPptxEdits>[1]
    const chartEdits: PptxChartEdit[] = []
    const seenChartPaths = new Set<string>()
    for (const slide of slides) {
      if (slide.blank || slide.copyOfIndex !== undefined) continue
      for (const chart of slide.charts) {
        if (seenChartPaths.has(chart.chartPath)) continue
        seenChartPaths.add(chart.chartPath)
        const draft = chartDrafts[chart.chartPath]
        if (draft && !sameChartData(draft, chart.data)) {
          chartEdits.push({ chartPath: chart.chartPath, data: draft })
        }
      }
    }
    const addedTextBoxOf = (block: UiTextBlock) => {
      const linkDraft = blockLinkDrafts[block.id]
      const link = (linkDraft ?? block.hyperlink ?? '').trim()
      return {
        text: drafts[block.id] ?? block.text,
        style: stylePatchOf(block.patchStyle, styleDrafts[block.id] ?? block.style) ?? undefined,
        name: block.name,
        box: boxDrafts[block.id] ?? block.box,
        ...(link ? { hyperlink: link } : {}),
      }
    }
    const newTablePayloadOf = (table: UiTable): PptxNewTable => {
      const link = (tableLinkDrafts[table.id] ?? table.hyperlink ?? '').trim()
      return {
        name: table.name,
        rowCount: table.rowCount,
        colCount: table.colCount,
        columnWidths: [...table.columnWidths],
        rowHeights: [...table.rowHeights],
        merges: table.merges.map((merge) => ({ ...merge })),
        cells: table.cells.map((cell) => ({
          row: cell.row,
          col: cell.col,
          text: drafts[cell.id] ?? cell.text,
          style: cellStyleDrafts[cell.id] ?? cell.style,
        })),
        ...(link ? { hyperlink: link } : {}),
      }
    }
    const animationEdits: { slideIndex: number; animations: readonly PptxTimelineAnimation[] }[] =
      []
    for (const slide of slides) {
      if (slide.blank || slide.copyOfIndex !== undefined || slide.originIndex === undefined) continue
      const draft = animationDrafts[slide.key]
      if (draft === undefined) continue
      const base = seed.slides.find((item) => item.index === slide.originIndex)?.animations ?? []
      if (!sameAnimations(draft, base)) {
        animationEdits.push({ slideIndex: slide.originIndex, animations: draft })
      }
    }
    const animationEditsBySlide = new Map(
      animationEdits.map((item) => [item.slideIndex, item.animations] as const),
    )
    const autoFitEdits: { slideIndex: number; sourceIndex: number; autoFit: PptxTextAutoFit }[] = []
    const autoFitBySlideKey = new Map<
      string,
      { sourceIndex: number; autoFit: PptxTextAutoFit }[]
    >()
    for (const slide of slides) {
      if (slide.blank || slide.copyOfIndex !== undefined || slide.originIndex === undefined) continue
      const list: { sourceIndex: number; autoFit: PptxTextAutoFit }[] = []
      for (const block of slide.blocks) {
        if (block.added) continue
        const draft = autoFitDrafts[block.id]
        if (draft === undefined || draft === (block.autoFit ?? 'none')) continue
        list.push({ sourceIndex: block.sourceIndex, autoFit: draft })
        autoFitEdits.push({
          slideIndex: slide.originIndex,
          sourceIndex: block.sourceIndex,
          autoFit: draft,
        })
      }
      if (list.length > 0) autoFitBySlideKey.set(slide.key, list)
    }
    if (usesDeckPlan) {
      const deck: PptxDeckSlide[] = []
      for (const slide of slides) {
        if (slide.blank) {
          const titleBlock =
            slide.blocks.find((block) => block.sourceIndex === 0) ?? slide.blocks[0]
          const bodyBlock = slide.blocks.find((block) => block.sourceIndex === 1) ?? slide.blocks[1]
          const title = titleBlock ? (drafts[titleBlock.id] ?? titleBlock.text) : ''
          const body = bodyBlock ? (drafts[bodyBlock.id] ?? bodyBlock.text) : ''
          const titleStyle = titleBlock
            ? stylePatchOf(titleBlock.patchStyle, styleDrafts[titleBlock.id] ?? titleBlock.style)
            : null
          const bodyStyle = bodyBlock
            ? stylePatchOf(bodyBlock.patchStyle, styleDrafts[bodyBlock.id] ?? bodyBlock.style)
            : null
          const extraTextBoxes = slide.blocks.filter((block) => block.added).map(addedTextBoxOf)
          const addedImages: PptxNewImage[] = slide.images.map((image) => {
            const state = imageDraftStates[image.id] ?? imageDraftBase(image)
            const link = state.hyperlink.trim()
            return {
              name: image.name,
              dataUrl: image.added ? image.src : (imageDrafts[image.id] ?? image.src),
              box: imageBoxDrafts[image.id] ?? image.box,
              ...(link ? { hyperlink: link } : {}),
            }
          })
          const extraShapes: PptxNewShape[] = slide.shapes.map((shape) => {
            const current = shapeDrafts[shape.id] ?? shapeDraftBase(shape)
            return {
              preset: current.preset,
              name: shape.name,
              box: current.box,
              fill: current.fill || null,
              fillGradient: current.fillGradient,
              line: current.line || null,
              lineWidth: current.lineWidth,
              lineDash: current.lineDash,
              ...(current.lineHead ? { lineHead: current.lineHead } : {}),
              ...(current.lineTail ? { lineTail: current.lineTail } : {}),
              ...(current.hyperlink.trim() ? { hyperlink: current.hyperlink.trim() } : {}),
              shadow: current.shadow,
              rotation: current.rotation,
              opacity: current.opacity,
              flipH: current.flipH,
              flipV: current.flipV,
            }
          })
          const addedTables = slide.tables.filter((table) => table.isNew).map(newTablePayloadOf)
          const notes = notesDrafts[slide.key] ?? slide.notes ?? ''
          const blankBackground =
            backgroundDrafts[slide.key] !== undefined &&
            backgroundDrafts[slide.key] !== slide.background
              ? backgroundDrafts[slide.key]
              : undefined
          const blankTransition =
            transitionDrafts[slide.key] !== undefined &&
            !sameTransition(transitionDrafts[slide.key]!, slide.transition)
              ? transitionDrafts[slide.key]
              : undefined
          const blankHidden =
            hiddenDrafts[slide.key] !== undefined && hiddenDrafts[slide.key] !== slide.hidden
              ? hiddenDrafts[slide.key]
              : undefined
          totalEdits +=
            extraTextBoxes.length +
            addedImages.length +
            extraShapes.length +
            addedTables.length +
            (notes.length > 0 ? 1 : 0) +
            (blankBackground !== undefined ? 1 : 0) +
            (blankTransition !== undefined ? 1 : 0) +
            (blankHidden !== undefined ? 1 : 0)
          deck.push({
            kind: 'blank',
            title,
            body,
            ...(titleStyle ? { titleStyle } : {}),
            ...(bodyStyle ? { bodyStyle } : {}),
            ...(blankBackground !== undefined ? { background: blankBackground } : {}),
            ...(blankTransition !== undefined ? { transition: blankTransition } : {}),
            ...(blankHidden !== undefined ? { hidden: blankHidden } : {}),
            ...(extraTextBoxes.length > 0 ? { extraTextBoxes } : {}),
            ...(addedImages.length > 0 ? { extraImages: addedImages } : {}),
            ...(extraShapes.length > 0 ? { extraShapes } : {}),
            ...(addedTables.length > 0 ? { addedTables } : {}),
            ...(notes.length > 0 ? { notes } : {}),
          })
          continue
        }
        const sourceIndex = slide.copyOfIndex ?? slide.originIndex
        if (!sourceIndex) continue
        const textEdits: PptxSlideTextEdit[] = []
        const boxEdits: PptxSlideBoxEdit[] = []
        for (const block of slide.blocks) {
          if (block.added) continue
          const currentText = drafts[block.id] ?? block.text
          const currentStyle = styleDrafts[block.id] ?? block.style
          const textChanged = currentText !== block.patchText
          const stylePatch = stylePatchOf(block.patchStyle, currentStyle)
          const linkDraft = blockLinkDrafts[block.id]
          const currentLink = (linkDraft ?? block.hyperlink ?? '').trim()
          const linkChanged = linkDraft !== undefined && currentLink !== (block.hyperlink ?? '')
          if (textChanged || stylePatch || linkChanged) {
            textEdits.push({
              sourceIndex: block.sourceIndex,
              text: currentText,
              ...(stylePatch ? { style: stylePatch } : {}),
              ...(linkChanged ? { hyperlink: currentLink || null } : {}),
            })
          }
          const boxDraft = boxDrafts[block.id]
          if (boxDraft && !sameBox(boxDraft, block.box)) {
            boxEdits.push({ sourceIndex: block.sourceIndex, box: boxDraft })
          }
        }
        const cellEdits: PptxSlideCellEdit[] = []
        const cellStyleEdits: PptxSlideTableCellStyleEdit[] = []
        const tableStructures: PptxSlideTableStructureEdit[] = []
        const tableGeometry: PptxSlideTableGeometryEdit[] = []
        const tableMerges: PptxSlideTableMergesEdit[] = []
        const addedTables = slide.tables.filter((table) => table.isNew).map(newTablePayloadOf)
        for (const table of slide.tables) {
          if (table.isNew) continue
          if (!sameMerges(table.merges, table.sourceMerges)) {
            tableMerges.push({
              sourceIndex: table.sourceIndex,
              merges: table.merges.map((merge) => ({ ...merge })),
            })
          }
          const ops = tableOpsDrafts[table.id]
          if (ops?.length) {
            tableStructures.push({ sourceIndex: table.sourceIndex, ops })
          }
          const columnsChanged = !sameNumberList(table.columnWidths, table.sourceColumnWidths)
          const rowsChanged = !sameNumberList(table.rowHeights, table.sourceRowHeights)
          const linkDraft = tableLinkDrafts[table.id]
          const currentLink = linkDraft !== undefined ? linkDraft.trim() : (table.hyperlink ?? '')
          const linkChanged = currentLink !== (table.hyperlink ?? '')
          if (columnsChanged || rowsChanged || linkChanged) {
            tableGeometry.push({
              sourceIndex: table.sourceIndex,
              ...(columnsChanged ? { columnWidths: [...table.columnWidths] } : {}),
              ...(rowsChanged ? { rowHeights: [...table.rowHeights] } : {}),
              ...(linkChanged ? { hyperlink: currentLink || null } : {}),
            })
          }
          for (const cell of table.cells) {
            const currentText = drafts[cell.id] ?? cell.text
            if (currentText !== cell.patchText) {
              cellEdits.push({
                sourceIndex: cell.sourceIndex,
                row: cell.row,
                col: cell.col,
                text: currentText,
              })
            }
            const currentStyle = cellStyleDrafts[cell.id] ?? cell.style
            if (!sameCellStyle(currentStyle, cell.patchStyle)) {
              cellStyleEdits.push({
                sourceIndex: cell.sourceIndex,
                row: cell.row,
                col: cell.col,
                style: currentStyle,
              })
            }
          }
        }
        const addedTextBoxes = slide.blocks.filter((block) => block.added).map(addedTextBoxOf)
        const deletedTextSources = deletedTextSourcesOf(seed, slide)
        const imageEdits: PptxSlideImageEdit[] = []
        const imageBoxEdits: PptxSlideImageBoxEdit[] = []
        const imageLayerMoves: PptxSlideLayerMove[] = []
        const addedImages: PptxNewImage[] = []
        for (const image of slide.images) {
          const currentSrc = imageDrafts[image.id] ?? image.src
          const currentBox = imageBoxDrafts[image.id] ?? image.box
          const currentState = imageDraftStates[image.id] ?? imageDraftBase(image)
          const currentLink = currentState.hyperlink.trim()
          if (image.added) {
            addedImages.push({
              name: image.name,
              dataUrl: currentSrc,
              box: currentBox,
              rotation: currentState.rotation,
              crop: currentState.crop,
              ...(currentLink ? { hyperlink: currentLink } : {}),
            })
            continue
          }
          if (currentSrc !== image.patchSrc) {
            imageEdits.push({ sourceIndex: image.sourceIndex, dataUrl: currentSrc })
          }
          const boxDraft = imageBoxDrafts[image.id]
          const boxChanged = Boolean(boxDraft && !sameBox(boxDraft, image.box))
          const rotationChanged = Math.abs(currentState.rotation - image.rotation) > 0.01
          const cropChanged = !sameCrop(currentState.crop, image.crop)
          const linkChanged = currentLink !== (image.hyperlink ?? '')
          if (boxChanged || rotationChanged || cropChanged || linkChanged) {
            imageBoxEdits.push({
              sourceIndex: image.sourceIndex,
              ...(boxChanged && boxDraft ? { box: boxDraft } : {}),
              ...(rotationChanged ? { rotation: currentState.rotation } : {}),
              ...(cropChanged ? { crop: currentState.crop } : {}),
              ...(linkChanged ? { hyperlink: currentLink || null } : {}),
            })
          }
          if (currentState.layer) {
            imageLayerMoves.push({ sourceIndex: image.sourceIndex, to: currentState.layer })
          }
        }
        const deletedImageSources = deletedImageSourcesOf(seed, slide)
        const shapeEdits: PptxSlideShapeEdit[] = []
        const addedShapes: PptxNewShape[] = []
        const shapeLayerMoves: PptxSlideLayerMove[] = []
        for (const shape of slide.shapes) {
          const current = shapeDrafts[shape.id] ?? shapeDraftBase(shape)
          if (shape.added) {
            addedShapes.push({
              preset: current.preset,
              name: shape.name,
              box: current.box,
              fill: current.fill || null,
              fillGradient: current.fillGradient,
              line: current.line || null,
              lineWidth: current.lineWidth,
              lineDash: current.lineDash,
              ...(current.lineHead ? { lineHead: current.lineHead } : {}),
              ...(current.lineTail ? { lineTail: current.lineTail } : {}),
              ...(current.hyperlink.trim() ? { hyperlink: current.hyperlink.trim() } : {}),
              shadow: current.shadow,
              rotation: current.rotation,
              opacity: current.opacity,
              flipH: current.flipH,
              flipV: current.flipV,
            })
            continue
          }
          const changed =
            current.preset !== shape.preset ||
            (current.fill || null) !== shape.fill ||
            !sameGradient(current.fillGradient, shape.fillGradient ?? null) ||
            (current.line || null) !== shape.line ||
            Math.abs(current.lineWidth - shape.lineWidth) > 0.001 ||
            current.lineDash !== (shape.lineDash ?? 'solid') ||
            current.lineHead !== (shape.lineHead ?? '') ||
            current.lineTail !== (shape.lineTail ?? '') ||
            current.shadow !== (shape.shadow ?? false) ||
            Math.abs(current.rotation - shape.rotation) > 0.01 ||
            current.opacity !== (shape.opacity ?? 100) ||
            current.flipH !== (shape.flipH ?? false) ||
            current.flipV !== (shape.flipV ?? false) ||
            (current.hyperlink.trim() || '') !== (shape.hyperlink ?? '') ||
            !sameBox(current.box, shape.box)
          if (changed) {
            const normalizedLink = current.hyperlink.trim()
            shapeEdits.push({
              sourceIndex: shape.sourceIndex,
              preset: current.preset,
              fill: current.fill || null,
              fillGradient: current.fillGradient,
              line: current.line || null,
              lineWidth: current.lineWidth,
              lineDash: current.lineDash,
              lineHead: current.lineHead || null,
              lineTail: current.lineTail || null,
              shadow: current.shadow,
              rotation: current.rotation,
              opacity: current.opacity,
              flipH: current.flipH,
              flipV: current.flipV,
              ...((normalizedLink || null) !== (shape.hyperlink ?? null)
                ? { hyperlink: normalizedLink || null }
                : {}),
              box: current.box,
            })
          }
          if (shapeDrafts[shape.id]?.layer) {
            shapeLayerMoves.push({
              sourceIndex: shape.sourceIndex,
              to: shapeDrafts[shape.id]!.layer!,
            })
          }
        }
        const deletedShapeSources = deletedShapeSourcesOf(seed, slide)
        const shapeGroupOps = groupOpsDrafts[slide.key] ?? []
        const currentNotes = notesDrafts[slide.key] ?? slide.notes ?? ''
        const baselineNotes = slide.notes ?? ''
        const notesValue =
          slide.copyOfIndex !== undefined
            ? currentNotes.length > 0
              ? currentNotes
              : undefined
            : currentNotes !== baselineNotes
              ? currentNotes
              : undefined
        const backgroundValue =
          backgroundDrafts[slide.key] !== undefined &&
          backgroundDrafts[slide.key] !== slide.background
            ? backgroundDrafts[slide.key]
            : undefined
        const transitionValue =
          transitionDrafts[slide.key] !== undefined &&
          !sameTransition(transitionDrafts[slide.key]!, slide.transition)
            ? transitionDrafts[slide.key]
            : undefined
        const hiddenValue =
          hiddenDrafts[slide.key] !== undefined && hiddenDrafts[slide.key] !== slide.hidden
            ? hiddenDrafts[slide.key]
            : undefined
        totalEdits +=
          textEdits.length +
          boxEdits.length +
          cellEdits.length +
          cellStyleEdits.length +
          tableStructures.reduce((sum, item) => sum + item.ops.length, 0) +
          tableGeometry.length +
          tableMerges.length +
          imageEdits.length +
          imageBoxEdits.length +
          imageLayerMoves.length +
          addedTextBoxes.length +
          deletedTextSources.length +
          addedImages.length +
          deletedImageSources.length +
          shapeEdits.length +
          addedShapes.length +
          deletedShapeSources.length +
          shapeLayerMoves.length +
          shapeGroupOps.length +
          (backgroundValue !== undefined ? 1 : 0) +
          (transitionValue !== undefined ? 1 : 0) +
          (hiddenValue !== undefined ? 1 : 0) +
          addedTables.length +
          (notesValue !== undefined ? 1 : 0)
        deck.push({
          kind: slide.copyOfIndex !== undefined ? 'copy' : 'keep',
          sourceIndex,
          ...(backgroundValue !== undefined ? { background: backgroundValue } : {}),
          ...(transitionValue !== undefined ? { transition: transitionValue } : {}),
          ...(hiddenValue !== undefined ? { hidden: hiddenValue } : {}),
          ...(textEdits.length > 0 ? { textEdits } : {}),
          ...(boxEdits.length > 0 ? { boxEdits } : {}),
          ...(cellEdits.length > 0 ? { cellEdits } : {}),
          ...(cellStyleEdits.length > 0 ? { cellStyleEdits } : {}),
          ...(tableStructures.length > 0 ? { tableStructures } : {}),
          ...(tableGeometry.length > 0 ? { tableGeometry } : {}),
          ...(tableMerges.length > 0 ? { tableMerges } : {}),
          ...(imageEdits.length > 0 ? { imageEdits } : {}),
          ...(imageBoxEdits.length > 0 ? { imageBoxEdits } : {}),
          ...(imageLayerMoves.length > 0 ? { imageLayerMoves } : {}),
          ...(deletedTextSources.length > 0 ? { deletedTextSources } : {}),
          ...(deletedImageSources.length > 0 ? { deletedImageSources } : {}),
          ...(addedTextBoxes.length > 0 ? { addedTextBoxes } : {}),
          ...(addedImages.length > 0 ? { addedImages } : {}),
          ...(shapeEdits.length > 0 ? { shapeEdits } : {}),
          ...(deletedShapeSources.length > 0 ? { deletedShapeSources } : {}),
          ...(addedShapes.length > 0 ? { addedShapes } : {}),
          ...(addedTables.length > 0 ? { addedTables } : {}),
          ...(shapeLayerMoves.length > 0 ? { shapeLayerMoves } : {}),
          ...(shapeGroupOps.length > 0 ? { shapeGroupOps } : {}),
          ...(animationEditsBySlide.has(sourceIndex)
            ? { animations: animationEditsBySlide.get(sourceIndex)! }
            : {}),
          ...(autoFitBySlideKey.has(slide.key)
            ? { textAutoFitEdits: autoFitBySlideKey.get(slide.key)! }
            : {}),
          ...(notesValue !== undefined ? { notes: notesValue } : {}),
        })
      }
      totalEdits += chartEdits.length + animationEdits.length + autoFitEdits.length
      editsPayload = {
        ...(chartEdits.length > 0 ? { chartEdits } : {}),
        ...(slideSizeChanges > 0 ? { slideSize: activeSlideSize } : {}),
        deck,
      }
    } else {
      const textEdits: PptxTextEdit[] = []
      const cellEdits: PptxTableCellEdit[] = []
      const cellStyleEdits: PptxTableCellStyleEdit[] = []
      const tableStructures: PptxSlideTableStructureEdit[] = []
      const tableGeometry: PptxSlideTableGeometryEdit[] = []
      for (const slide of slides) {
        if (slide.originIndex === undefined) continue
        for (const block of slide.blocks) {
          if (block.added) continue
          const text = drafts[block.id] ?? block.text
          const styleDraft = styleDrafts[block.id]
          const stylePatch = styleDraft ? stylePatchOf(block.style, styleDraft) : null
          if (text !== block.text || stylePatch) {
            textEdits.push({
              slideIndex: slide.originIndex,
              sourceIndex: block.sourceIndex,
              text,
              ...(stylePatch ? { style: stylePatch } : {}),
            })
          }
        }
        for (const table of slide.tables) {
          if (table.isNew) continue
          const ops = tableOpsDrafts[table.id]
          if (ops?.length) {
            tableStructures.push({
              slideIndex: slide.originIndex,
              sourceIndex: table.sourceIndex,
              ops,
            })
          }
          const columnsChanged = !sameNumberList(table.columnWidths, table.sourceColumnWidths)
          const rowsChanged = !sameNumberList(table.rowHeights, table.sourceRowHeights)
          const linkDraft = tableLinkDrafts[table.id]
          const currentLink = linkDraft !== undefined ? linkDraft.trim() : (table.hyperlink ?? '')
          const linkChanged = currentLink !== (table.hyperlink ?? '')
          if (columnsChanged || rowsChanged || linkChanged) {
            tableGeometry.push({
              slideIndex: slide.originIndex,
              sourceIndex: table.sourceIndex,
              ...(columnsChanged ? { columnWidths: [...table.columnWidths] } : {}),
              ...(rowsChanged ? { rowHeights: [...table.rowHeights] } : {}),
              ...(linkChanged ? { hyperlink: currentLink || null } : {}),
            })
          }
          for (const cell of table.cells) {
            const text = drafts[cell.id] ?? cell.text
            if (text !== cell.text) {
              cellEdits.push({
                slideIndex: slide.originIndex,
                sourceIndex: cell.sourceIndex,
                row: cell.row,
                col: cell.col,
                text,
              })
            }
            const currentStyle = cellStyleDrafts[cell.id] ?? cell.style
            if (!sameCellStyle(currentStyle, cell.patchStyle)) {
              cellStyleEdits.push({
                slideIndex: slide.originIndex,
                sourceIndex: cell.sourceIndex,
                row: cell.row,
                col: cell.col,
                style: currentStyle,
              })
            }
          }
        }
      }
      totalEdits =
        textEdits.length +
        cellEdits.length +
        cellStyleEdits.length +
        tableStructures.reduce((sum, item) => sum + item.ops.length, 0) +
        tableGeometry.length +
        chartEdits.length +
        animationEdits.length +
        autoFitEdits.length
      editsPayload = {
        ...(chartEdits.length > 0 ? { chartEdits } : {}),
        textEdits,
        cellEdits,
        ...(cellStyleEdits.length > 0 ? { cellStyleEdits } : {}),
        ...(tableStructures.length > 0 ? { tableStructures } : {}),
        ...(tableGeometry.length > 0 ? { tableGeometry } : {}),
        ...(animationEdits.length > 0 ? { slideAnimations: animationEdits } : {}),
        ...(autoFitEdits.length > 0 ? { textAutoFitEdits: autoFitEdits } : {}),
      }
    }
    if (
      totalEdits === 0 &&
      chartEdits.length === 0 &&
      newTablesCount === 0 &&
      structuralChanges === 0 &&
      shapeChanges === 0 &&
      basicShapeChanges === 0 &&
      layoutChanges === 0 &&
      imageChanges === 0 &&
      notesChanges === 0 &&
      slideSizeChanges === 0 &&
      layoutPathChanges === 0 &&
      groupOpChanges === 0 &&
      animationChanges === 0 &&
      autoFitChanges === 0
    ) {
      toast.error(t('noChanges'))
      return false
    }
    setSaving(true)
    try {
      const layoutPathEdits: { slideIndex: number; layoutPath: string }[] = []
      for (let slidePos = 0; slidePos < slides.length; slidePos += 1) {
        const slide = slides[slidePos]!
        const draft = layoutDrafts[slide.key]
        if (!draft) continue
        const sourceIndex = slide.copyOfIndex ?? slide.originIndex
        const base =
          sourceIndex !== undefined
            ? seed.slides.find((item) => item.index === sourceIndex)?.layoutPath
            : seed.slides[0]?.layoutPath
        // 写回结果里的页序与界面列表顺序一致（含新增页、复制页、重排后的页），按最终页序定位。
        if (draft !== base) layoutPathEdits.push({ slideIndex: slidePos, layoutPath: draft })
      }
      totalEdits += layoutPathEdits.length
      const result = await patchPptxEdits(originalBytes, editsPayload)
      let nextBytes: Uint8Array
      if (result.bytes) {
        nextBytes = result.bytes
      } else if (layoutPathEdits.length > 0 && !result.reason) {
        // 仅切换版式、没有其它编辑时，整稿写回可能不产出字节：直接以原文件作为版式切换输入。
        nextBytes = new Uint8Array(originalBytes.slice(0))
      } else {
        toast.error(patchReasonText(result.reason, t))
        return false
      }
      if (layoutPathEdits.length > 0) {
        const layoutResult = await patchPptxSlideLayouts(nextBytes, layoutPathEdits)
        if (!layoutResult.bytes) {
          toast.error(patchReasonText(layoutResult.reason, t))
          return false
        }
        nextBytes = layoutResult.bytes
      }
      const copy = new Uint8Array(nextBytes.byteLength)
      copy.set(nextBytes)
      const output = new Blob([copy], { type: PPTX_MIME })
      const outputName = editedFileName(name, t('editedSuffix'))
      const adjusted = structuralChanges + shapeChanges + basicShapeChanges + slideSizeChanges
      const summary =
        adjusted > 0
          ? t('summaryBoth', { edits: totalEdits, adjusted })
          : t('summaryEdits', { edits: totalEdits })
      if (!skipDownloadOnSave) {
        downloadBlob(output, outputName, { revokeDelayMs: 30_000 })
        toast.success(t('generatedCopy', { name: outputName, summary }))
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

  // 把保存句柄交给查看器：点「打印」时若这里有未保存的改稿，查看器先调用 save 再切回预览，
  // 避免用户没点保存就直接打印时改稿被丢掉。每次渲染重新登记，保证闭包里的状态最新。
  React.useEffect(() => {
    if (!registerSaveHandle) return
    registerSaveHandle({
      isDirty: () => historyRef.current.past.length > 0,
      save: () => save(),
    })
    return () => registerSaveHandle(null)
  })

  const collabSlides = React.useMemo<CollabUiSlide[]>(
    () =>
      slides.map((slide) => ({
        ...slide,
        images: slide.images.map((image) => {
          const { patchSrc, ...rest } = image
          return patchSrc === undefined ? image : rest
        }),
      })),
    [slides],
  )

  const collabFields = React.useMemo(
    () => ({
      slides: collabSlides,
      drafts,
      tableOpsDrafts,
      cellStyleDrafts,
      styleDrafts,
      boxDrafts,
      blockLinkDrafts,
      tableLinkDrafts,
      imageDrafts,
      imageBoxDrafts,
      imageDraftStates,
      shapeDrafts,
      chartDrafts,
      notesDrafts,
      backgroundDrafts,
      transitionDrafts,
      hiddenDrafts,
      slideSizeDraft,
    }),
    [
      collabSlides,
      drafts,
      tableOpsDrafts,
      cellStyleDrafts,
      styleDrafts,
      boxDrafts,
      blockLinkDrafts,
      tableLinkDrafts,
      imageDrafts,
      imageBoxDrafts,
      imageDraftStates,
      shapeDrafts,
      chartDrafts,
      notesDrafts,
      backgroundDrafts,
      transitionDrafts,
      hiddenDrafts,
      slideSizeDraft,
    ],
  )

  const applyRemoteFields = React.useCallback((patch: Record<string, unknown>) => {
    resetHistoryRef.current = true
    if (Array.isArray(patch.slides)) {
      const nextSlides = (patch.slides as CollabUiSlide[]).map((slide) => ({
        ...slide,
        images: slide.images.map((image) => ({
          ...image,
          patchSrc: image.patchSrc ?? image.src,
        })),
      }))
      setSlides(nextSlides)
      setActiveSlideKey((currentKey) => {
        if (nextSlides.some((slide) => slide.key === currentKey)) return currentKey
        return (nextSlides.find((slide) => !slide.hidden) ?? nextSlides[0])?.key ?? ''
      })
    }
    if (typeof patch.drafts === 'object' && patch.drafts !== null) {
      setDrafts(patch.drafts as Record<string, string>)
    }
    if (typeof patch.tableOpsDrafts === 'object' && patch.tableOpsDrafts !== null) {
      setTableOpsDrafts(patch.tableOpsDrafts as Record<string, PptxTableStructureOp[]>)
    }
    if (typeof patch.cellStyleDrafts === 'object' && patch.cellStyleDrafts !== null) {
      setCellStyleDrafts(patch.cellStyleDrafts as Record<string, PptxTableCellStyle>)
    }
    if (typeof patch.styleDrafts === 'object' && patch.styleDrafts !== null) {
      setStyleDrafts(patch.styleDrafts as Record<string, PptxTextStyleState>)
    }
    if (typeof patch.boxDrafts === 'object' && patch.boxDrafts !== null) {
      setBoxDrafts(patch.boxDrafts as Record<string, PptxTextBoxGeometry>)
    }
    if (typeof patch.blockLinkDrafts === 'object' && patch.blockLinkDrafts !== null) {
      setBlockLinkDrafts(patch.blockLinkDrafts as Record<string, string>)
    }
    if (typeof patch.tableLinkDrafts === 'object' && patch.tableLinkDrafts !== null) {
      setTableLinkDrafts(patch.tableLinkDrafts as Record<string, string>)
    }
    if (typeof patch.imageDrafts === 'object' && patch.imageDrafts !== null) {
      setImageDrafts(patch.imageDrafts as Record<string, string>)
    }
    if (typeof patch.imageBoxDrafts === 'object' && patch.imageBoxDrafts !== null) {
      setImageBoxDrafts(patch.imageBoxDrafts as Record<string, PptxTextBoxGeometry>)
    }
    if (typeof patch.imageDraftStates === 'object' && patch.imageDraftStates !== null) {
      setImageDraftStates(patch.imageDraftStates as Record<string, ImageDraftState>)
    }
    if (typeof patch.shapeDrafts === 'object' && patch.shapeDrafts !== null) {
      setShapeDrafts(patch.shapeDrafts as Record<string, ShapeDraftState>)
    }
    if (typeof patch.chartDrafts === 'object' && patch.chartDrafts !== null) {
      setChartDrafts(patch.chartDrafts as Record<string, PptxChartData>)
    }
    if (typeof patch.notesDrafts === 'object' && patch.notesDrafts !== null) {
      setNotesDrafts(patch.notesDrafts as Record<string, string>)
    }
    if (typeof patch.backgroundDrafts === 'object' && patch.backgroundDrafts !== null) {
      setBackgroundDrafts(patch.backgroundDrafts as Record<string, string | null>)
    }
    if (typeof patch.transitionDrafts === 'object' && patch.transitionDrafts !== null) {
      setTransitionDrafts(patch.transitionDrafts as Record<string, PptxSlideTransition | null>)
    }
    if (typeof patch.hiddenDrafts === 'object' && patch.hiddenDrafts !== null) {
      setHiddenDrafts(patch.hiddenDrafts as Record<string, boolean>)
    }
    if (patch.slideSizeDraft === null || typeof patch.slideSizeDraft === 'object') {
      if ('slideSizeDraft' in patch) setSlideSizeDraft(patch.slideSizeDraft as PptxSlideSize | null)
    }
  }, [])

  const collab = useOfficeCollabDocument({
    fileId: loading || loadError ? undefined : collabFileId,
    scope: 'pptx',
    fields: collabFields,
    onRemoteFields: applyRemoteFields,
    onConflict: () => toast.warning(t('collabConflict')),
  })

  const handleRootKeyDownWithSave = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (event.nativeEvent.isComposing) return
    const mod = event.metaKey || event.ctrlKey
    const key = event.key.toLowerCase()
    if (mod && key === 'f') {
      event.preventDefault()
      event.stopPropagation()
      findInputRef.current?.focus()
      return
    }
    if (mod && key === 's') {
      event.preventDefault()
      event.stopPropagation()
      void save()
      return
    }
    handleRootKeyDown(event)
  }

  return (
    // eslint-disable-next-line jsx-a11y/no-static-element-interactions -- 根容器只监听编辑器级快捷键(Ctrl+Z/Y 等)，具体交互由内部控件处理，容器本身不需要交互 role。
    <div
      data-testid="pptx-edit-panel"
      className="flex min-h-0 flex-1 flex-col bg-shell-panel"
      aria-busy={loading || saving}
      onKeyDown={handleRootKeyDownWithSave}
    >
      <Input
        ref={imageInputRef}
        type="file"
        accept="image/png,image/jpeg,image/gif"
        className="hidden"
        data-testid="pptx-edit-image-input"
        onChange={(event) => void handleImageInputChange(event)}
      />
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2">
        <div className="flex min-w-0 flex-1 items-center gap-1.5 text-label text-muted-foreground">
          <span className="shrink-0 font-medium text-foreground">{t('headerTitle')}</span>
          <span aria-hidden className="shrink-0">
            ·
          </span>
          <span className="min-w-0 flex-1 truncate" data-tooltip={t('supportText')}>
            {t('supportText')}
          </span>
          {changedCount > 0 ? (
            <span className="ml-2 shrink-0 rounded-md bg-muted-soft px-1.5 py-0.5 text-size-badge text-foreground">
              {t('changedCount', { count: changedCount })}
            </span>
          ) : null}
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
                data-testid="pptx-edit-undo"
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
                data-testid="pptx-edit-redo"
              >
                <Redo2 className="h-3.5 w-3.5" />
              </Button>
            </span>
          </Tooltip>
          <OfficeCollabPresence
            active={collab.active}
            connected={collab.connected}
            peers={collab.peers}
            testIdPrefix="pptx-collab"
          />
          <Button variant="ghost" size="sm" onClick={onClose}>
            <X className="h-4 w-4" />
            {t('exitEditing')}
          </Button>
          <Tooltip content={`${t('saveAsPpt')} · Ctrl+S`}>
            <span className="inline-flex">
              <Button
                variant="default"
                size="sm"
                onClick={() => void save()}
                disabled={loading || saving || !!loadError || changedCount === 0}

                data-testid="pptx-edit-save"
              >
                {saving ? (
                  <Loading iconOnly size="md" className="h-4 w-4" />
                ) : (
                  <Save className="h-4 w-4" />
                )}
                {saving ? t('generating') : t('saveAsPpt')}
              </Button>
            </span>
          </Tooltip>
        </div>
      </div>

      <div className="flex min-h-0 flex-1">
        {loading ? (
          <div className="empty-state-center flex-1" role="status" aria-live="polite">
            <Loading iconOnly size="md" className="mr-2 h-5 w-5" />
            {t('preparing')}
          </div>
        ) : loadError ? (
          <div className="flex-1 p-4">
            <div
              role="alert"
              className="rounded-md bg-destructive-soft px-3 py-3 text-body text-destructive"
            >
              {loadError}
            </div>
          </div>
        ) : (
          <>
            <aside className="w-52 shrink-0 overflow-y-auto border-r border-line-divider bg-background p-2">
              <div className="mb-1 px-1 text-size-badge text-muted-foreground">
                {t('slidesCount', { count: slides.length })}
              </div>
              <div className="mb-2 flex items-center justify-between gap-0.5 px-1">
                <Tooltip content={t('addBlankSlide')}>
                  <Button
                    variant="ghost"
                    size="icon-xs"
                    onClick={addBlankSlide}
                    aria-label={t('addBlankSlide')}
                    data-testid="pptx-edit-add-slide"
                  >
                    <Plus className="h-3.5 w-3.5" />
                  </Button>
                </Tooltip>
                <Tooltip content={t('duplicateSlide')}>
                  <span className="inline-flex">
                    <Button
                      variant="ghost"
                      size="icon-xs"
                      onClick={duplicateSlide}
                      disabled={!active}
                      aria-label={t('duplicateSlide')}
                      data-testid="pptx-edit-duplicate-slide"
                    >
                      <Copy className="h-3.5 w-3.5" />
                    </Button>
                  </span>
                </Tooltip>
                <Tooltip content={t('deleteSlide')}>
                  <span className="inline-flex">
                    <Button
                      variant="ghost"
                      size="icon-xs"
                      onClick={deleteSlide}
                      disabled={!active || slides.length <= 1}
                      aria-label={t('deleteSlide')}
                      data-testid="pptx-edit-delete-slide"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </span>
                </Tooltip>
                <Tooltip content={t('moveSlideUp')}>
                  <span className="inline-flex">
                    <Button
                      variant="ghost"
                      size="icon-xs"
                      onClick={() => moveSlide(-1)}
                      disabled={!active || activeNumber <= 1}
                      aria-label={t('moveSlideUp')}
                      data-testid="pptx-edit-move-up"
                    >
                      <ArrowUp className="h-3.5 w-3.5" />
                    </Button>
                  </span>
                </Tooltip>
                <Tooltip content={t('moveSlideDown')}>
                  <span className="inline-flex">
                    <Button
                      variant="ghost"
                      size="icon-xs"
                      onClick={() => moveSlide(1)}
                      disabled={!active || activeNumber >= slides.length}
                      aria-label={t('moveSlideDown')}
                      data-testid="pptx-edit-move-down"
                    >
                      <ArrowDown className="h-3.5 w-3.5" />
                    </Button>
                  </span>
                </Tooltip>
              </div>
              <Button
                variant="outline"
                size="xs"
                onClick={() => {
                  setAiPanelOpen((prev) => {
                    const next = !prev
                    if (next) {
                      setRewriteOpen(false)
                      setSpeakerNotesOpen(false)
                      setBeautifyOpen(false)
                    }
                    return next
                  })
                }}
                disabled={loading || !!loadError}
                aria-expanded={aiPanelOpen}
                data-testid="pptx-ai-outline-toggle"
                className="mb-2 w-full"
              >
                <Sparkles className="h-3.5 w-3.5" />
                {t('aiSlidesToggle')}
              </Button>
              <div className="flex flex-col gap-1">
                {slides.map((slide, position) => {
                  const modified = slideIsModified(slide)
                  const isActive = slide.key === active?.key
                  return (
                    <Button
                      size="sm"
                      variant={isActive ? 'secondary' : 'ghost'}
                      key={slide.key}
                      type="button"
                      data-testid={`pptx-edit-slide-${position + 1}`}
                      onClick={() => setActiveSlideKey(slide.key)}
                      aria-current={isActive ? 'true' : undefined}
                      className="flex items-start gap-2 text-left"
                    >
                      <span className="mt-0.5 shrink-0 tabular-nums text-size-badge">
                        {position + 1}
                      </span>
                      <span className="min-w-0 flex-1 truncate">{slideTitleOf(slide)}</span>
                      {slide.blank || slide.copyOfIndex !== undefined ? (
                        <span className="mt-0.5 shrink-0 rounded bg-muted-soft px-1 text-size-badge text-foreground">
                          {slide.blank ? t('badgeNew') : t('badgeCopy')}
                        </span>
                      ) : modified ? (
                        <span
                          className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-primary"
                          aria-hidden
                        />
                      ) : null}
                    </Button>
                  )
                })}
              </div>
            </aside>

            <div className="min-h-0 flex-1 overflow-y-auto p-4">
              {!active ? (
                <div className="empty-state-center">{t('noEditableSlides')}</div>
              ) : (
                <div className="mx-auto flex w-full max-w-4xl flex-col gap-3">
                  {aiPanelOpen ? (
                    <PptxAiOutlinePanel
                      activeSlideNumber={activeNumber}
                      onInsert={insertAiOutlineSlides}
                      onClose={() => setAiPanelOpen(false)}
                    />
                  ) : null}
                  {rewriteOpen ? (
                    <PptxSlideRewritePanel
                      slideKey={active.key}
                      slideNumber={activeNumber}
                      getPayload={buildSpeakerNotesPayload}
                      onApply={applySlideRewrite}
                      onClose={() => setRewriteOpen(false)}
                    />
                  ) : null}
                  {beautifyOpen ? (
                    <PptxBeautifyPanel
                      slideCount={slides.length}
                      activeNumber={activeNumber}
                      onBeautify={applyBeautify}
                      onInsertTemplate={insertTemplateSlide}
                      onClose={() => setBeautifyOpen(false)}
                    />
                  ) : null}
                  <div className="flex flex-wrap items-center gap-2">
                    <div className="text-body font-medium text-foreground">
                      {t('slideNumber', { number: activeNumber })}
                    </div>
                    <span className="text-size-badge text-muted-foreground">
                      {active.blocks.length === 0 &&
                      active.tables.length === 0 &&
                      active.images.length === 0 &&
                      active.shapes.length === 0
                        ? t('noEditableContent')
                        : [
                            active.blocks.length > 0
                              ? t('textBoxCount', { count: active.blocks.length })
                              : null,
                            active.tables.length > 0
                              ? t('tableCount', { count: active.tables.length })
                              : null,
                            active.images.length > 0
                              ? t('imageCount', { count: active.images.length })
                              : null,
                            active.shapes.length > 0
                              ? t('shapeCount', { count: active.shapes.length })
                              : null,
                          ]
                            .filter(Boolean)
                            .join(' · ')}
                    </span>
                    {active.otherShapeCount > 0 ? (
                      <span className="text-size-badge text-muted-foreground">
                        · {t('otherShapesKept', { count: active.otherShapeCount })}
                      </span>
                    ) : null}
                    <div className="ml-auto flex items-center gap-1">
                      <Button
                        variant="outline"
                        size="xs"
                        onClick={() => {
                          setRewriteOpen((prev) => {
                            const next = !prev
                            if (next) {
                              setAiPanelOpen(false)
                              setSpeakerNotesOpen(false)
                              setBeautifyOpen(false)
                            }
                            return next
                          })
                        }}
                        disabled={loading || !!loadError}
                        aria-expanded={rewriteOpen}
                        aria-label={t('aiRewriteToggle')}
                        data-testid="pptx-ai-rewrite-toggle"
                      >
                        <MagicIcon className="h-3.5 w-3.5" />
                        {t('aiRewriteToggle')}
                      </Button>
                      <Button
                        variant="outline"
                        size="xs"
                        onClick={() => {
                          setBeautifyOpen((prev) => {
                            const next = !prev
                            if (next) {
                              setAiPanelOpen(false)
                              setRewriteOpen(false)
                              setSpeakerNotesOpen(false)
                            }
                            return next
                          })
                        }}
                        disabled={loading || !!loadError}
                        aria-expanded={beautifyOpen}
                        aria-label={t('beautifyToggle')}
                        data-testid="pptx-beautify-toggle"
                      >
                        <Palette className="h-3.5 w-3.5" />
                        {t('beautifyToggle')}
                      </Button>
                      <Button
                        variant="outline"
                        size="xs"
                        onClick={addTable}
                        aria-label={t('insertTable')}
                        data-testid="pptx-edit-add-table"
                      >
                        <Table2 className="h-3.5 w-3.5" />
                        {t('insertTable')}
                      </Button>
                      <Button
                        variant="outline"
                        size="xs"
                        onClick={addShape}
                        aria-label={t('insertShape')}
                        data-testid="pptx-edit-add-shape"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        {t('insertShape')}
                      </Button>
                      <Button
                        variant="outline"
                        size="xs"
                        onClick={chooseAddImage}
                        aria-label={t('insertImage')}
                        data-testid="pptx-edit-add-image"
                      >
                        <ImagePlus className="h-3.5 w-3.5" />
                        {t('insertImage')}
                      </Button>
                      <Button
                        variant="outline"
                        size="xs"
                        onClick={addTextBox}
                        aria-label={t('addTextBox')}
                        data-testid="pptx-edit-add-textbox"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        {t('addTextBox')}
                      </Button>
                    </div>
                  </div>

                  <details
                    className="group rounded-md bg-muted-soft px-3 py-2"
                    data-testid="pptx-edit-slide-layout-card"
                  >
                    <summary className="flex cursor-pointer list-none flex-wrap items-center gap-2 text-label [&::-webkit-details-marker]:hidden">
                      <ChevronRight
                        className="h-3.5 w-3.5 shrink-0 text-muted-foreground transition-transform group-open:rotate-90"
                        aria-hidden
                      />
                      <span className="font-medium text-foreground">{t('slideLayoutLabel')}</span>
                    </summary>
                    <div className="mt-2 flex flex-wrap items-center gap-2">
                      <NativeSelect
                        aria-label={t('slideLayoutLabel')}
                        value={
                          layoutDrafts[active.key] ??
                          seed?.slides.find(
                            (item) => item.index === (active.copyOfIndex ?? active.originIndex),
                          )?.layoutPath ??
                          (active.blank ? seed?.slides[0]?.layoutPath : undefined) ??
                          ''
                        }
                        onChange={(event) =>
                          setLayoutDrafts((prev) => ({ ...prev, [active.key]: event.target.value }))
                        }
                        disabled={(seed?.layouts?.length ?? 0) === 0}
                        className="h-7 rounded-md border border-line-container bg-background px-1 text-size-badge text-foreground outline-none"
                      >
                        <option value="">{t('slideLayoutKeep')}</option>
                        {(seed?.layouts ?? []).map((layout) => (
                          <option key={layout.layoutPath} value={layout.layoutPath}>
                            {layout.name || layout.layoutPath}
                          </option>
                        ))}
                      </NativeSelect>
                      {(() => {
                        const currentPath =
                          layoutDrafts[active.key] ??
                          (active.originIndex !== undefined
                            ? seed?.slides.find((item) => item.index === active.originIndex)
                                ?.layoutPath
                            : undefined)
                        const info = (seed?.layouts ?? []).find(
                          (item) => item.layoutPath === currentPath,
                        )
                        const colorEntries = Object.entries(info?.themeColors ?? {})
                        const effectStyles = info?.themeEffectStyles ?? []
                        const hasFonts = Boolean(info?.themeMajorFont || info?.themeMinorFont)
                        if (
                          !info ||
                          (!hasFonts && colorEntries.length === 0 && effectStyles.length === 0)
                        )
                          return null
                        return (
                          <>
                            {hasFonts ? (
                              <p className="w-full text-size-badge text-muted-foreground">
                                {t('slideLayoutThemeFonts', {
                                  major: info.themeMajorFont || '—',
                                  minor: info.themeMinorFont || '—',
                                })}
                              </p>
                            ) : null}
                            {colorEntries.length > 0 ? (
                              <div className="flex w-full flex-wrap items-center gap-1">
                                {colorEntries.slice(0, 12).map(([token, hex]) => (
                                  <span
                                    key={token}
                                    aria-label={`${token} #${hex}`}
                                    className="inline-block h-3.5 w-3.5 rounded-xs border border-line-container"
                                    style={{ backgroundColor: `#${hex}` }}
                                  />
                                ))}
                              </div>
                            ) : null}
                            {effectStyles.length > 0 ? (
                              <p className="w-full text-size-badge text-muted-foreground">
                                {t('slideLayoutThemeEffects', { effects: effectStyles.join('、') })}
                              </p>
                            ) : null}
                          </>
                        )
                      })()}
                    </div>
                  </details>

                  <details
                    className="group rounded-md bg-muted-soft px-3 py-2"
                    data-testid="pptx-edit-slide-size-card"
                  >
                    <summary className="flex cursor-pointer list-none flex-wrap items-center gap-2 text-label [&::-webkit-details-marker]:hidden">
                      <ChevronRight
                        className="h-3.5 w-3.5 shrink-0 text-muted-foreground transition-transform group-open:rotate-90"
                        aria-hidden
                      />
                      <span className="font-medium text-foreground">{t('slideSizeLabel')}</span>
                      {slideSizeChanges > 0 ? (
                        <span className="rounded-md bg-muted-soft px-1.5 py-0.5 text-size-badge text-foreground">
                          {t('modifiedLabel')}
                        </span>
                      ) : null}
                    </summary>
                    <div className="mt-2 flex flex-wrap items-center gap-2">
                      <NativeSelect
                        value={activeSlidePreset}
                        onChange={(event) => {
                          const preset = SLIDE_SIZE_PRESETS.find(
                            (item) => item.id === event.target.value,
                          )
                          if (!preset) return
                          setSlideSizeDraft(
                            Math.abs(preset.cx - originalSlideSize.cx) <= 1 &&
                              Math.abs(preset.cy - originalSlideSize.cy) <= 1
                              ? null
                              : { cx: preset.cx, cy: preset.cy },
                          )
                        }}
                        aria-label={t('slideSizeLabel')}
                        data-testid="pptx-edit-slide-size"
                        className="h-7 rounded-md border border-line-container bg-background px-1.5 text-label text-foreground outline-none focus-visible:border-line-focus"
                      >
                        {activeSlidePreset === 'custom' ? (
                          <option value="custom">{t('slideSizeCustom')}</option>
                        ) : null}
                        {SLIDE_SIZE_PRESETS.map((preset) => (
                          <option key={preset.id} value={preset.id}>
                            {t(preset.labelKey)}
                          </option>
                        ))}
                      </NativeSelect>
                      <span className="text-size-badge text-muted-foreground">
                        {t('slideSizeHint')}
                      </span>
                      {slideSizeChanges > 0 ? (
                        <Button
                          variant="ghost"
                          size="xs"
                          onClick={() => setSlideSizeDraft(null)}
                          className="ml-auto"
                          data-testid="pptx-edit-slide-size-reset"
                        >
                          <RotateCcw className="h-3.5 w-3.5" />
                          {t('slideSizeReset')}
                        </Button>
                      ) : null}
                    </div>
                  </details>

                  <div
                    className="flex flex-wrap items-center gap-2 rounded-md bg-muted-soft px-3 py-2 text-label text-foreground"
                    data-testid="pptx-edit-find-card"
                  >
                    <span className="font-medium">{t('findReplaceTitle')}</span>
                    <Input
                      ref={findInputRef}
                      value={findQuery}
                      onChange={(event) => setFindQuery(event.target.value)}
                      onKeyDown={(event) => {
                        if (event.key === 'Escape') {
                          event.preventDefault()
                          event.currentTarget.blur()
                        }
                      }}
                      placeholder={t('findPlaceholder')}
                      aria-label={t('findPlaceholder')}
                      data-testid="pptx-edit-find-input"
                      className="h-7 w-32 rounded-md border border-line-container bg-background px-2 text-label text-foreground outline-none placeholder:text-muted-foreground focus-visible:border-line-focus"
                    />
                    <Input
                      value={replaceQuery}
                      onChange={(event) => setReplaceQuery(event.target.value)}
                      onKeyDown={(event) => {
                        if (event.key === 'Escape') {
                          event.preventDefault()
                          event.currentTarget.blur()
                        }
                      }}
                      placeholder={t('replacePlaceholder')}
                      aria-label={t('replacePlaceholder')}
                      data-testid="pptx-edit-replace-input"
                      className="h-7 w-32 rounded-md border border-line-container bg-background px-2 text-label text-foreground outline-none placeholder:text-muted-foreground focus-visible:border-line-focus"
                    />
                    <label className="inline-flex cursor-pointer items-center gap-1 text-size-badge text-muted-foreground">
                      <Checkbox
                        checked={findMatchCase}
                        onChange={setFindMatchCase}
                        data-testid="pptx-edit-find-match-case"
                        className="h-3.5 w-3.5"
                      />
                      {t('findMatchCase')}
                    </label>
                    {findQuery ? (
                      <span
                        className="text-size-badge text-muted-foreground"
                        data-testid="pptx-edit-find-count"
                      >
                        {t('findMatchCount', { count: findMatchCount })}
                      </span>
                    ) : null}
                    <Button
                      variant="outline"
                      size="xs"
                      onClick={handleReplaceAll}
                      disabled={!findQuery || findMatchCount === 0}
                      className="ml-auto"
                      data-testid="pptx-edit-replace-all"
                    >
                      {t('replaceAll')}
                    </Button>
                  </div>

                  <details
                    className="group rounded-md bg-muted-soft px-3 py-2 text-label text-muted-foreground"
                    data-testid={`pptx-edit-background-card-${activeNumber}`}
                  >
                    <summary className="flex cursor-pointer list-none items-center gap-1.5 text-label [&::-webkit-details-marker]:hidden">
                      <ChevronRight
                        className="h-3.5 w-3.5 shrink-0 text-muted-foreground transition-transform group-open:rotate-90"
                        aria-hidden
                      />
                      <span className="font-medium text-foreground">{t('slideBackground')}</span>
                      {activeBackgroundModified ? (
                        <span className="rounded-md bg-muted-soft px-1.5 py-0.5 text-size-badge text-foreground">
                          {t('modifiedLabel')}
                        </span>
                      ) : null}
                    </summary>
                    <div className="mb-1.5 mt-2 flex items-center justify-end gap-2">
                      <div className="flex items-center gap-1">
                        <Button
                          variant="ghost"
                          size="xs"
                          onClick={applyBackgroundToAllSlides}
                          data-testid={`pptx-edit-background-apply-all-${activeNumber}`}
                        >
                          {t('applyToAllSlides')}
                        </Button>
                        {activeBackgroundModified ? (
                          <Button
                            variant="ghost"
                            size="xs"
                            onClick={() => setBackgroundDraft(active.key, active.background)}
                            aria-label={t('restoreBackgroundAria')}
                            data-testid={`pptx-edit-background-reset-${activeNumber}`}
                          >
                            <RotateCcw className="h-3.5 w-3.5" />
                            {t('restoreOriginalBackground')}
                          </Button>
                        ) : null}
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <NativeSelect
                        value={activeBackground ?? ''}
                        onChange={(event) =>
                          setBackgroundDraft(
                            active.key,
                            event.target.value === '' ? null : event.target.value,
                          )
                        }
                        aria-label={t('slideBackgroundColorAria', { number: activeNumber })}
                        data-testid={`pptx-edit-background-select-${activeNumber}`}
                        className="h-7 rounded-md border border-line-container bg-background px-1.5 text-label text-foreground outline-none focus-visible:border-line-focus"
                      >
                        {SLIDE_BACKGROUND_OPTIONS.map((option) => (
                          <option key={option.value} value={option.value}>
                            {t(option.labelKey)}
                          </option>
                        ))}
                        {activeBackground &&
                        !SLIDE_BACKGROUND_OPTIONS.some(
                          (option) => option.value.toLowerCase() === activeBackground.toLowerCase(),
                        ) ? (
                          <option value={activeBackground}>{t('currentColor')}</option>
                        ) : null}
                      </NativeSelect>
                      <label className="inline-flex h-7 cursor-pointer items-center gap-1 rounded-md border border-line-container bg-background px-1.5 text-size-badge text-muted-foreground hover:bg-muted">
                        <Input
                          type="color"
                          value={safeHexColor(activeEffectiveBackground)}
                          onChange={(event) =>
                            setBackgroundDraft(active.key, event.target.value.toUpperCase())
                          }
                          aria-label={t('slideBackgroundCustomAria', { number: activeNumber })}
                          data-testid={`pptx-edit-background-color-${activeNumber}`}
                          className="inline-block h-4 w-4 cursor-pointer rounded-none border-0 bg-transparent p-0 shadow-none"
                        />
                        {t('customColor')}
                      </label>
                      <span
                        className="h-5 w-5 rounded border border-line-container"
                        style={{ backgroundColor: safeHexColor(activeEffectiveBackground) }}
                        aria-hidden
                      />
                    </div>
                  </details>

                  <details
                    className="group rounded-md bg-muted-soft px-3 py-2 text-label text-muted-foreground"
                    data-testid={`pptx-edit-transition-card-${activeNumber}`}
                  >
                    <summary className="flex cursor-pointer list-none items-center gap-1.5 text-label [&::-webkit-details-marker]:hidden">
                      <ChevronRight
                        className="h-3.5 w-3.5 shrink-0 text-muted-foreground transition-transform group-open:rotate-90"
                        aria-hidden
                      />
                      <span className="font-medium text-foreground">{t('transitionEffect')}</span>
                      {activeTransitionModified ? (
                        <span className="rounded-md bg-muted-soft px-1.5 py-0.5 text-size-badge text-foreground">
                          {t('modifiedLabel')}
                        </span>
                      ) : null}
                    </summary>
                    <div className="mb-1.5 mt-2 flex items-center justify-end gap-2">
                      <div className="flex items-center gap-1">
                        <Button
                          variant="ghost"
                          size="xs"
                          onClick={applyTransitionToAllSlides}
                          data-testid={`pptx-edit-transition-apply-all-${activeNumber}`}
                        >
                          {t('applyToAllSlides')}
                        </Button>
                        {activeTransitionModified ? (
                          <Button
                            variant="ghost"
                            size="xs"
                            onClick={() => {
                              setTransitionDrafts((prev) => {
                                const next = { ...prev }
                                delete next[active.key]
                                return next
                              })
                            }}
                            aria-label={t('restoreTransitionAria')}
                            data-testid={`pptx-edit-transition-reset-${activeNumber}`}
                          >
                            <RotateCcw className="h-3.5 w-3.5" />
                            {t('restoreOriginalTransition')}
                          </Button>
                        ) : null}
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <NativeSelect
                        value={activeTransition?.effect ?? ''}
                        onChange={(event) => {
                          const value = event.target.value as '' | PptxSlideTransitionEffect
                          if (!value) {
                            setTransitionDraft(active.key, null)
                            return
                          }
                          setTransitionDraft(active.key, {
                            effect: value,
                            speed: activeTransition?.speed ?? 'med',
                            ...(activeTransition?.advanceMs
                              ? { advanceMs: activeTransition.advanceMs }
                              : {}),
                          })
                        }}
                        aria-label={t('transitionAria', { number: activeNumber })}
                        data-testid={`pptx-edit-transition-select-${activeNumber}`}
                        className="h-7 rounded-md border border-line-container bg-background px-1.5 text-label text-foreground outline-none focus-visible:border-line-focus"
                      >
                        {SLIDE_TRANSITION_OPTIONS.map((option) => (
                          <option key={option.value} value={option.value}>
                            {t(option.labelKey)}
                          </option>
                        ))}
                      </NativeSelect>
                      <NativeSelect
                        value={activeTransition?.speed ?? 'med'}
                        disabled={!activeTransition}
                        onChange={(event) => {
                          if (!activeTransition) return
                          setTransitionDraft(active.key, {
                            effect: activeTransition.effect,
                            speed: event.target.value as PptxSlideTransition['speed'],
                            ...(activeTransition.advanceMs
                              ? { advanceMs: activeTransition.advanceMs }
                              : {}),
                          })
                        }}
                        aria-label={t('transitionSpeedAria', { number: activeNumber })}
                        data-testid={`pptx-edit-transition-speed-${activeNumber}`}
                        className="h-7 rounded-md border border-line-container bg-background px-1.5 text-label text-foreground outline-none focus-visible:border-line-focus disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        {SLIDE_TRANSITION_SPEED_OPTIONS.map((option) => (
                          <option key={option.value} value={option.value}>
                            {t(option.labelKey)}
                          </option>
                        ))}
                      </NativeSelect>
                      <label className="inline-flex items-center gap-1 text-size-badge text-muted-foreground">
                        {t('transitionAutoAdvance')}
                        <Input
                          type="number"
                          min={1}
                          max={600}
                          step={0.5}
                          disabled={!activeTransition}
                          value={
                            activeTransition?.advanceMs
                              ? String(activeTransition.advanceMs / 1000)
                              : ''
                          }
                          onChange={(event) => {
                            if (!activeTransition) return
                            const raw = event.target.value.trim()
                            if (!raw) {
                              setTransitionDraft(active.key, {
                                effect: activeTransition.effect,
                                speed: activeTransition.speed,
                              })
                              return
                            }
                            const seconds = Number(raw)
                            if (!Number.isFinite(seconds) || seconds <= 0) return
                            const advanceMs = Math.min(
                              600000,
                              Math.max(1000, Math.round(seconds * 1000)),
                            )
                            setTransitionDraft(active.key, {
                              effect: activeTransition.effect,
                              speed: activeTransition.speed,
                              advanceMs,
                            })
                          }}
                          aria-label={t('transitionAutoAdvanceAria', { number: activeNumber })}
                          data-testid={`pptx-edit-transition-advance-${activeNumber}`}
                          className="h-7 w-16 rounded-md border border-line-container bg-background px-1.5 text-label text-foreground outline-none focus-visible:border-line-focus disabled:cursor-not-allowed disabled:opacity-50"
                        />
                        {t('transitionAutoAdvanceUnit')}
                      </label>
                    </div>
                  </details>

                  <details
                    className="group rounded-md bg-muted-soft px-3 py-2 text-label text-muted-foreground"
                    data-testid={`pptx-edit-animation-card-${activeNumber}`}
                  >
                    <summary className="flex cursor-pointer list-none items-center gap-1.5 text-label [&::-webkit-details-marker]:hidden">
                      <ChevronRight
                        className="h-3.5 w-3.5 shrink-0 text-muted-foreground transition-transform group-open:rotate-90"
                        aria-hidden
                      />
                      <span className="font-medium text-foreground">{t('animationSection')}</span>
                      {activeAnimationsModified ? (
                        <span className="rounded-md bg-muted-soft px-1.5 py-0.5 text-size-badge text-foreground">
                          {t('modifiedLabel')}
                        </span>
                      ) : null}
                    </summary>
                    {!activeAnimationSupported || !active ? (
                      <p className="mt-2 text-size-badge text-muted-foreground">
                        {t('animationInheritedHint')}
                      </p>
                    ) : (
                      <div className="mt-2 space-y-2">
                        {activeAnimations.length === 0 ? (
                          <p className="text-size-badge text-muted-foreground">
                            {t('animationEmpty')}
                          </p>
                        ) : null}
                        {activeAnimations.map((animation, index) => (
                          <div
                            key={index}
                            className="flex flex-wrap items-center gap-1.5 rounded-md bg-background px-2 py-1.5"
                            data-testid={`pptx-edit-animation-row-${index}`}
                          >
                            <NativeSelect
                              aria-label={t('animationTargetLabel')}
                              value={String(animation.sourceIndex)}
                              onChange={(event) =>
                                updateAnimation(index, { sourceIndex: Number(event.target.value) })
                              }
                              data-testid={`pptx-edit-animation-target-${index}`}
                              className="h-7 max-w-[8.5rem] rounded-md border border-line-container bg-background px-1 text-size-badge text-foreground outline-none"
                            >
                              {animationTargets.some(
                                (target) => target.sourceIndex === animation.sourceIndex,
                              ) ? null : (
                                <option value={String(animation.sourceIndex)}>
                                  {t('animationShapeDefault', { n: animation.sourceIndex })}
                                </option>
                              )}
                              {animationTargets.map((target) => (
                                <option key={target.sourceIndex} value={String(target.sourceIndex)}>
                                  {target.label}
                                </option>
                              ))}
                            </NativeSelect>
                            <NativeSelect
                              aria-label={t('animationEffectLabel')}
                              value={animation.effect}
                              onChange={(event) =>
                                updateAnimation(index, {
                                  effect: event.target.value as PptxTimelineEffect,
                                })
                              }
                              data-testid={`pptx-edit-animation-effect-${index}`}
                              className="h-7 rounded-md border border-line-container bg-background px-1 text-size-badge text-foreground outline-none"
                            >
                              {PPTX_ANIMATION_EFFECT_OPTIONS.map((option) => (
                                <option key={option.value} value={option.value}>
                                  {t(option.labelKey)}
                                </option>
                              ))}
                            </NativeSelect>
                            <NativeSelect
                              aria-label={t('animationTriggerLabel')}
                              value={animation.trigger}
                              onChange={(event) =>
                                updateAnimation(index, {
                                  trigger: event.target.value as PptxTimelineTrigger,
                                })
                              }
                              data-testid={`pptx-edit-animation-trigger-${index}`}
                              className="h-7 rounded-md border border-line-container bg-background px-1 text-size-badge text-foreground outline-none"
                            >
                              {PPTX_ANIMATION_TRIGGER_OPTIONS.map((option) => (
                                <option key={option.value} value={option.value}>
                                  {t(option.labelKey)}
                                </option>
                              ))}
                            </NativeSelect>
                            <Input
                              type="number"
                              min={100}
                              max={60000}
                              step={100}
                              value={String(animation.durationMs)}
                              onChange={(event) => {
                                const value = Number(event.target.value)
                                if (Number.isFinite(value) && value >= 100 && value <= 60000) {
                                  updateAnimation(index, { durationMs: Math.round(value) })
                                }
                              }}
                              aria-label={t('animationDurationLabel')}
                              data-testid={`pptx-edit-animation-duration-${index}`}
                              className="h-7 w-20 rounded-md border border-line-container bg-background px-1.5 text-label text-foreground outline-none focus-visible:border-line-focus"
                            />
                            <Input
                              type="number"
                              min={0}
                              max={60000}
                              step={100}
                              value={animation.delayMs ? String(animation.delayMs) : ''}
                              onChange={(event) => {
                                const raw = event.target.value.trim()
                                if (!raw) {
                                  updateAnimation(index, { delayMs: undefined })
                                  return
                                }
                                const value = Number(raw)
                                if (Number.isFinite(value) && value >= 0 && value <= 60000) {
                                  updateAnimation(index, { delayMs: Math.round(value) })
                                }
                              }}
                              placeholder={t('animationDelayLabel')}
                              aria-label={t('animationDelayLabel')}
                              data-testid={`pptx-edit-animation-delay-${index}`}
                              className="h-7 w-20 rounded-md border border-line-container bg-background px-1.5 text-label text-foreground outline-none focus-visible:border-line-focus"
                            />
                            <Button
                              size="icon-xs"
                              variant="ghost"
                              type="button"
                              onClick={() => removeAnimation(index)}
                              aria-label={t('animationRemove')}
                              data-testid={`pptx-edit-animation-remove-${index}`}
                            >
                              <X className="h-3.5 w-3.5" />
                            </Button>
                          </div>
                        ))}
                        <div className="flex justify-end">
                          <Button
                            variant="outline"
                            size="xs"
                            type="button"
                            onClick={addAnimation}
                            disabled={animationTargets.length === 0}
                            data-testid="pptx-edit-animation-add"
                          >
                            {t('animationAdd')}
                          </Button>
                        </div>
                      </div>
                    )}
                  </details>

                  <div
                    className="rounded-md bg-muted-soft px-3 py-2 text-label text-muted-foreground"
                    data-testid={`pptx-edit-slideshow-card-${activeNumber}`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <label className="inline-flex cursor-pointer items-center gap-2 text-label text-foreground">
                        <Checkbox
                          checked={activeHidden}
                          onChange={(checked) => setHiddenDraft(active.key, checked)}
                          data-testid={`pptx-edit-hidden-${activeNumber}`}
                          className="h-4 w-4"
                        />
                        <span>{t('hideSlide')}</span>
                      </label>
                      {activeHiddenModified ? (
                        <span className="rounded-md bg-muted-soft px-1.5 py-0.5 text-size-badge text-foreground">
                          {t('modifiedLabel')}
                        </span>
                      ) : null}
                    </div>
                    <p className="mt-1 text-size-badge text-muted-foreground">
                      {t('hideSlideHint')}
                    </p>
                  </div>

                  <details
                    className="group rounded-md bg-muted-soft px-3 py-2 text-label text-muted-foreground"
                    data-testid={`pptx-edit-notes-card-${activeNumber}`}
                  >
                    <summary className="flex cursor-pointer list-none items-center gap-1.5 text-label [&::-webkit-details-marker]:hidden">
                      <ChevronRight
                        className="h-3.5 w-3.5 shrink-0 text-muted-foreground transition-transform group-open:rotate-90"
                        aria-hidden
                      />
                      <span className="font-medium text-foreground">{t('speakerNotes')}</span>
                      {activeNotesModified ? (
                        <span className="rounded-md bg-muted-soft px-1.5 py-0.5 text-size-badge text-foreground">
                          {t('modifiedLabel')}
                        </span>
                      ) : null}
                    </summary>
                    <div className="mb-1.5 mt-2 flex items-center justify-end gap-2">
                      <div className="flex items-center gap-1">
                        {activeNotesModified ? (
                          <Button
                            variant="ghost"
                            size="xs"
                            onClick={() => setNotesDraft(active.key, active.notes ?? '')}
                            aria-label={t('restoreNotesAria')}
                            data-testid="pptx-edit-notes-reset"
                          >
                            <RotateCcw className="h-3.5 w-3.5" />
                            {t('restoreOriginal')}
                          </Button>
                        ) : null}
                        <Button
                          variant="ghost"
                          size="xs"
                          onClick={() => {
                            setSpeakerNotesOpen((prev) => {
                              const next = !prev
                              if (next) {
                                setAiPanelOpen(false)
                                setRewriteOpen(false)
                                setBeautifyOpen(false)
                              }
                              return next
                            })
                          }}
                          aria-expanded={speakerNotesOpen}
                          data-testid="pptx-speaker-toggle"
                        >
                          <Sparkles className="h-3.5 w-3.5" />
                          {t('aiSpeakerToggle')}
                        </Button>
                      </div>
                    </div>
                    <Textarea
                      value={activeNotes}
                      onChange={(event) => setNotesDraft(active.key, event.target.value)}
                      rows={2}
                      aria-label={t('notesAria', { number: activeNumber })}
                      placeholder={t('notesPlaceholder')}
                      data-testid={`pptx-edit-notes-${activeNumber}`}
                      className="min-h-14 resize-y font-sans text-label leading-5"
                    />
                  </details>

                  {speakerNotesOpen ? (
                    <PptxSpeakerNotesPanel
                      slideKey={active.key}
                      slideNumber={activeNumber}
                      hasExistingNotes={activeNotes.trim().length > 0}
                      getPayload={buildSpeakerNotesPayload}
                      onApply={applySpeakerNotes}
                      onClose={() => setSpeakerNotesOpen(false)}
                    />
                  ) : null}

                  {active.blocks.length === 0 &&
                  active.tables.length === 0 &&
                  active.images.length === 0 &&
                  active.shapes.length === 0 ? (
                    <div className="empty-state-center">
                      <FileText className="mr-2 h-5 w-5" />
                      {t('emptySlideHint')}
                    </div>
                  ) : (
                    <>
                      {active.shapes.length > 0 ? (
                        <div
                          className="flex flex-col gap-2"
                          data-testid={`pptx-edit-shapes-${activeNumber}`}
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="text-label font-medium text-foreground">
                              {t('shapesAndLayout')}
                              <span className="ml-1.5 font-normal text-muted-foreground">
                                {t('shapeCount', { count: active.shapes.length })}
                              </span>
                            </div>
                            <div className="flex items-center gap-1">
                              <Button
                                variant="outline"
                                size="xs"
                                onClick={() => distributeShapes('horizontal')}
                                disabled={active.shapes.length < 3}
                                data-testid="pptx-edit-distribute-h"
                              >
                                {t('distributeHorizontal')}
                              </Button>
                              <Button
                                variant="outline"
                                size="xs"
                                onClick={() => distributeShapes('vertical')}
                                disabled={active.shapes.length < 3}
                                data-testid="pptx-edit-distribute-v"
                              >
                                {t('distributeVertical')}
                              </Button>
                              <Button
                                variant="outline"
                                size="xs"
                                onClick={() => alignShapes('left')}
                                disabled={active.shapes.length < 2}
                                data-testid="pptx-edit-align-left"
                              >
                                {t('shapeAlignLeft')}
                              </Button>
                              <Button
                                variant="outline"
                                size="xs"
                                onClick={() => alignShapes('centerH')}
                                disabled={active.shapes.length < 2}
                                data-testid="pptx-edit-align-centerH"
                              >
                                {t('shapeAlignCenterH')}
                              </Button>
                              <Button
                                variant="outline"
                                size="xs"
                                onClick={() => alignShapes('right')}
                                disabled={active.shapes.length < 2}
                                data-testid="pptx-edit-align-right"
                              >
                                {t('shapeAlignRight')}
                              </Button>
                              <Button
                                variant="outline"
                                size="xs"
                                onClick={() => alignShapes('top')}
                                disabled={active.shapes.length < 2}
                                data-testid="pptx-edit-align-top"
                              >
                                {t('shapeAlignTop')}
                              </Button>
                              <Button
                                variant="outline"
                                size="xs"
                                onClick={() => alignShapes('middleV')}
                                disabled={active.shapes.length < 2}
                                data-testid="pptx-edit-align-middleV"
                              >
                                {t('shapeAlignMiddleV')}
                              </Button>
                              <Button
                                variant="outline"
                                size="xs"
                                onClick={() => alignShapes('bottom')}
                                disabled={active.shapes.length < 2}
                                data-testid="pptx-edit-align-bottom"
                              >
                                {t('shapeAlignBottom')}
                              </Button>
                            </div>
                          </div>
                          {(() => {
                            const pendingOps = groupOpsDrafts[active.key] ?? []
                            const selected = groupSelectDrafts[active.key] ?? []
                            const slideGroups =
                              active.originIndex !== undefined
                                ? (seed?.slides.find((item) => item.index === active.originIndex)
                                    ?.groups ?? [])
                                : []
                            if (
                              pendingOps.length === 0 &&
                              selected.length === 0 &&
                              slideGroups.length === 0
                            ) {
                              return null
                            }
                            return (
                              <div className="flex flex-col gap-1.5 rounded-md bg-muted-soft px-2 py-1.5 text-size-badge">
                                {pendingOps.length > 0 ? (
                                  <div className="flex flex-wrap items-center gap-1.5">
                                    <span className="text-muted-foreground">
                                      {t('shapeGroupPending', {
                                        summary: pendingOps
                                          .map((op) =>
                                            op.kind === 'group'
                                              ? t('shapeGroupPendingGroup', {
                                                  count: op.sourceIndexes.length,
                                                })
                                              : t('shapeGroupPendingUngroup', {
                                                  index: op.groupIndex + 1,
                                                }),
                                          )
                                          .join('、'),
                                      })}
                                    </span>
                                    <Button
                                      variant="ghost"
                                      size="xs"
                                      onClick={() => undoGroupOp(active.key)}
                                      data-testid="pptx-edit-shape-group-undo"
                                    >
                                      {t('shapeGroupUndo')}
                                    </Button>
                                  </div>
                                ) : null}
                                {slideGroups.length > 0 ? (
                                  <div className="flex flex-wrap items-center gap-1.5">
                                    <span className="text-muted-foreground">
                                      {t('shapeGroupsExisting')}
                                    </span>
                                    {slideGroups.map((group) => (
                                      <Button
                                        key={group.groupIndex}
                                        variant="ghost"
                                        size="xs"
                                        onClick={() =>
                                          addGroupOp(active.key, {
                                            kind: 'ungroup',
                                            groupIndex: group.groupIndex,
                                          })
                                        }
                                        data-testid={
                                          'pptx-edit-shape-ungroup-' +
                                          activeNumber +
                                          '-' +
                                          group.groupIndex
                                        }
                                      >
                                        {t('shapeUngroupNamed', {
                                          name: group.name,
                                          count: group.childCount,
                                        })}
                                      </Button>
                                    ))}
                                  </div>
                                ) : null}
                                {selected.length > 0 ? (
                                  <div className="flex flex-wrap items-center gap-1.5">
                                    <span className="text-muted-foreground">
                                      {t('shapeGroupSelectedCount', { count: selected.length })}
                                    </span>
                                    {selected.length >= 2 ? (
                                      <Button
                                        variant="outline"
                                        size="xs"
                                        onClick={() =>
                                          addGroupOp(active.key, {
                                            kind: 'group',
                                            sourceIndexes: [...selected].sort((a, b) => a - b),
                                          })
                                        }
                                        data-testid="pptx-edit-shape-group-apply"
                                      >
                                        {t('shapeGroupApply')}
                                      </Button>
                                    ) : null}
                                    <Button
                                      variant="ghost"
                                      size="xs"
                                      onClick={() => clearGroupSelection(active.key)}
                                      data-testid="pptx-edit-shape-group-clear"
                                    >
                                      {t('shapeGroupClear')}
                                    </Button>
                                  </div>
                                ) : null}
                              </div>
                            )
                          })()}
                          {active.shapes.map((shape) => {
                            const state = shapeStateOf(shape)
                            const box = state.box
                            const styleChanged =
                              !shape.added &&
                              (state.preset !== shape.preset ||
                                (state.fill || null) !== shape.fill ||
                                !sameGradient(state.fillGradient, shape.fillGradient ?? null) ||
                                (state.line || null) !== shape.line ||
                                Math.abs(state.lineWidth - shape.lineWidth) > 0.001 ||
                                state.lineDash !== (shape.lineDash ?? 'solid') ||
                                state.lineHead !== (shape.lineHead ?? '') ||
                                state.lineTail !== (shape.lineTail ?? '') ||
                                state.shadow !== (shape.shadow ?? false) ||
                                Math.abs(state.rotation - shape.rotation) > 0.01 ||
                                state.opacity !== (shape.opacity ?? 100) ||
                                state.flipH !== (shape.flipH ?? false) ||
                                state.flipV !== (shape.flipV ?? false) ||
                                (state.hyperlink.trim() || '') !== (shape.hyperlink ?? '') ||
                                !sameBox(box, shape.box))
                            const modified = shape.added || styleChanged || state.layer !== null
                            const fillOptions = colorOptionsWith(SHAPE_FILL_OPTIONS, state.fill)
                            const gradientValue = state.fillGradient
                              ? (SHAPE_GRADIENT_OPTIONS.find(
                                  (option) =>
                                    option.gradient &&
                                    sameGradient(option.gradient, state.fillGradient),
                                )?.value ?? 'custom')
                              : ''
                            const lineOptions = colorOptionsWith(SHAPE_LINE_OPTIONS, state.line)
                            const lineWidthValue = SHAPE_LINE_WIDTH_OPTIONS.includes(
                              state.lineWidth as (typeof SHAPE_LINE_WIDTH_OPTIONS)[number],
                            )
                              ? state.lineWidth
                              : state.lineWidth
                            const lineWidthOptions = SHAPE_LINE_WIDTH_OPTIONS.includes(
                              state.lineWidth as (typeof SHAPE_LINE_WIDTH_OPTIONS)[number],
                            )
                              ? SHAPE_LINE_WIDTH_OPTIONS
                              : [...SHAPE_LINE_WIDTH_OPTIONS, lineWidthValue].sort((a, b) => a - b)
                            const opacityPresets = [0, 25, 50, 75, 100]
                            const opacityOptions = opacityPresets.includes(state.opacity)
                              ? opacityPresets
                              : [...opacityPresets, state.opacity].sort((a, b) => a - b)
                            const selectClass =
                              'h-7 rounded-md border border-line-container bg-background px-1.5 text-label text-foreground outline-none focus-visible:border-line-focus'
                            return (
                              <div
                                key={shape.id}
                                data-testid={`pptx-edit-shape-${activeNumber}-${shape.sourceIndex}`}
                                className="rounded-lg bg-muted-soft p-3"
                              >
                                <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                                  <div className="flex min-w-0 items-center gap-1.5 text-label">
                                    <span className="truncate font-medium text-foreground">
                                      {shape.name}
                                    </span>
                                    <span className="shrink-0 text-size-badge text-muted-foreground">
                                      {(() => {
                                        const preset = SHAPE_PRESET_OPTIONS.find(
                                          (option) => option.value === state.preset,
                                        )
                                        return preset ? t(preset.labelKey) : null
                                      })()}
                                    </span>
                                    {shape.added ? (
                                      <span className="shrink-0 rounded-md bg-muted-soft px-1.5 py-0.5 text-size-badge text-foreground">
                                        {t('addedLabel')}
                                      </span>
                                    ) : modified ? (
                                      <span className="shrink-0 rounded-md bg-muted-soft px-1.5 py-0.5 text-size-badge text-foreground">
                                        {t('modifiedLabel')}
                                      </span>
                                    ) : null}
                                  </div>
                                  <div className="flex shrink-0 items-center gap-1">
                                    {!shape.added && active.originIndex !== undefined ? (
                                      <Button
                                        variant="ghost"
                                        size="xs"
                                        onClick={() =>
                                          toggleGroupSelect(active.key, shape.sourceIndex)
                                        }
                                        data-testid={
                                          'pptx-edit-shape-group-toggle-' +
                                          activeNumber +
                                          '-' +
                                          shape.sourceIndex
                                        }
                                      >
                                        {(groupSelectDrafts[active.key] ?? []).includes(
                                          shape.sourceIndex,
                                        )
                                          ? t('shapeGroupUnselect')
                                          : t('shapeGroupSelect')}
                                      </Button>
                                    ) : null}
                                    {modified ? (
                                      <Button
                                        variant="ghost"
                                        size="xs"
                                        onClick={() => resetShape(shape)}
                                        aria-label={t('restoreShapeStyleAria', {
                                          name: shape.name,
                                        })}
                                        data-testid={`pptx-edit-shape-reset-${activeNumber}-${shape.sourceIndex}`}
                                      >
                                        <RotateCcw className="h-3.5 w-3.5" />
                                        {t(shape.added ? 'restoreDefault' : 'restoreOriginalStyle')}
                                      </Button>
                                    ) : null}
                                    <Tooltip content={t('duplicateBlock')}>
                                      <Button
                                        variant="ghost"
                                        size="icon-xs"
                                        onClick={() => duplicateShape(shape)}
                                        aria-label={t('duplicateBlock')}
                                        data-testid={`pptx-edit-shape-duplicate-${activeNumber}-${shape.sourceIndex}`}
                                        className="text-muted-foreground hover:text-foreground"
                                      >
                                        <Copy className="h-3.5 w-3.5" />
                                      </Button>
                                    </Tooltip>
                                    <Button
                                      variant="ghost"
                                      size="icon-xs"
                                      onClick={() => deleteShape(shape)}
                                      aria-label={t('deleteShapeAria', { name: shape.name })}
                                      data-testid={`pptx-edit-shape-delete-${activeNumber}-${shape.sourceIndex}`}
                                      className="text-muted-foreground hover:text-destructive"
                                    >
                                      <Trash2 className="h-3.5 w-3.5" />
                                    </Button>
                                  </div>
                                </div>
                                <div className="mb-2 flex flex-wrap items-center gap-1.5 text-size-badge text-muted-foreground">
                                  <label className="inline-flex items-center gap-1">
                                    <span>{t('shapeType')}</span>
                                    <NativeSelect
                                      value={state.preset}
                                      onChange={(event) =>
                                        patchShapeDraft(shape, {
                                          preset: event.target.value as PptxShapePreset,
                                        })
                                      }
                                      aria-label={t('shapeTypeAria', { name: shape.name })}
                                      data-testid={`pptx-edit-shape-preset-${activeNumber}-${shape.sourceIndex}`}
                                      className={selectClass}
                                    >
                                      {SHAPE_PRESET_OPTIONS.map((option) => (
                                        <option key={option.value} value={option.value}>
                                          {t(option.labelKey)}
                                        </option>
                                      ))}
                                    </NativeSelect>
                                  </label>
                                  <label className="inline-flex items-center gap-1">
                                    <span>{t('shapeFill')}</span>
                                    <NativeSelect
                                      value={state.fill}
                                      onChange={(event) =>
                                        patchShapeDraft(shape, {
                                          fill: event.target.value,
                                          fillGradient: null,
                                        })
                                      }
                                      aria-label={t('shapeFillAria', { name: shape.name })}
                                      data-testid={`pptx-edit-shape-fill-${activeNumber}-${shape.sourceIndex}`}
                                      className={selectClass}
                                    >
                                      {fillOptions.map((option) => (
                                        <option key={option.value} value={option.value}>
                                          {t(option.labelKey)}
                                        </option>
                                      ))}
                                    </NativeSelect>
                                  </label>
                                  <label className="inline-flex items-center gap-1">
                                    <span>{t('shapeGradient')}</span>
                                    <NativeSelect
                                      value={gradientValue}
                                      onChange={(event) => {
                                        if (event.target.value === 'custom') return
                                        const option = SHAPE_GRADIENT_OPTIONS.find(
                                          (item) => item.value === event.target.value,
                                        )
                                        patchShapeDraft(shape, {
                                          fillGradient: option?.gradient ?? null,
                                        })
                                      }}
                                      aria-label={t('shapeGradientAria', { name: shape.name })}
                                      data-testid={`pptx-edit-shape-gradient-${activeNumber}-${shape.sourceIndex}`}
                                      className={selectClass}
                                    >
                                      {gradientValue === 'custom' ? (
                                        <option value="custom">{t('gradientCustom')}</option>
                                      ) : null}
                                      {SHAPE_GRADIENT_OPTIONS.map((option) => (
                                        <option key={option.value} value={option.value}>
                                          {t(option.labelKey)}
                                        </option>
                                      ))}
                                    </NativeSelect>
                                  </label>
                                  <label className="inline-flex items-center gap-1">
                                    <span>{t('shapeBorder')}</span>
                                    <NativeSelect
                                      value={state.line}
                                      onChange={(event) =>
                                        patchShapeDraft(shape, { line: event.target.value })
                                      }
                                      aria-label={t('shapeBorderColorAria', { name: shape.name })}
                                      data-testid={`pptx-edit-shape-line-${activeNumber}-${shape.sourceIndex}`}
                                      className={selectClass}
                                    >
                                      {lineOptions.map((option) => (
                                        <option key={option.value} value={option.value}>
                                          {t(option.labelKey)}
                                        </option>
                                      ))}
                                    </NativeSelect>
                                  </label>
                                  <label className="inline-flex items-center gap-1">
                                    <span>{t('shapeWeight')}</span>
                                    <NativeSelect
                                      value={state.lineWidth}
                                      onChange={(event) =>
                                        patchShapeDraft(shape, {
                                          lineWidth: Number(event.target.value),
                                        })
                                      }
                                      aria-label={t('shapeBorderWeightAria', { name: shape.name })}
                                      data-testid={`pptx-edit-shape-width-${activeNumber}-${shape.sourceIndex}`}
                                      className={selectClass}
                                    >
                                      {lineWidthOptions.map((option) => (
                                        <option key={option} value={option}>
                                          {t('borderWidthValue', { value: option })}
                                        </option>
                                      ))}
                                    </NativeSelect>
                                  </label>
                                  <label className="inline-flex items-center gap-1">
                                    <span>{t('shapeLineDash')}</span>
                                    <NativeSelect
                                      value={state.lineDash}
                                      onChange={(event) =>
                                        patchShapeDraft(shape, {
                                          lineDash: event.target.value as PptxShapeLineDash,
                                        })
                                      }
                                      aria-label={t('shapeLineDashAria', { name: shape.name })}
                                      data-testid={`pptx-edit-shape-dash-${activeNumber}-${shape.sourceIndex}`}
                                      className={selectClass}
                                    >
                                      {SHAPE_LINE_DASH_OPTIONS.map((option) => (
                                        <option key={option.value} value={option.value}>
                                          {t(option.labelKey)}
                                        </option>
                                      ))}
                                    </NativeSelect>
                                  </label>
                                  {state.preset === 'line' ? (
                                    <>
                                      <label className="inline-flex items-center gap-1">
                                        <span>{t('shapeLineHead')}</span>
                                        <NativeSelect
                                          value={state.lineHead}
                                          onChange={(event) =>
                                            patchShapeDraft(shape, {
                                              lineHead: event.target.value as PptxLineEnd | '',
                                            })
                                          }
                                          aria-label={t('shapeLineHeadAria', {
                                            name: shape.name,
                                          })}
                                          data-testid={`pptx-edit-shape-line-head-${activeNumber}-${shape.sourceIndex}`}
                                          className={selectClass}
                                        >
                                          {SHAPE_LINE_END_OPTIONS.map((option) => (
                                            <option key={option.value} value={option.value}>
                                              {t(option.labelKey)}
                                            </option>
                                          ))}
                                        </NativeSelect>
                                      </label>
                                      <label className="inline-flex items-center gap-1">
                                        <span>{t('shapeLineTail')}</span>
                                        <NativeSelect
                                          value={state.lineTail}
                                          onChange={(event) =>
                                            patchShapeDraft(shape, {
                                              lineTail: event.target.value as PptxLineEnd | '',
                                            })
                                          }
                                          aria-label={t('shapeLineTailAria', {
                                            name: shape.name,
                                          })}
                                          data-testid={`pptx-edit-shape-line-tail-${activeNumber}-${shape.sourceIndex}`}
                                          className={selectClass}
                                        >
                                          {SHAPE_LINE_END_OPTIONS.map((option) => (
                                            <option key={option.value} value={option.value}>
                                              {t(option.labelKey)}
                                            </option>
                                          ))}
                                        </NativeSelect>
                                      </label>
                                    </>
                                  ) : null}
                                  <label className="inline-flex items-center gap-1">
                                    <span>{t('shapeShadow')}</span>
                                    <NativeSelect
                                      value={state.shadow ? 'outer' : 'none'}
                                      onChange={(event) =>
                                        patchShapeDraft(shape, {
                                          shadow: event.target.value === 'outer',
                                        })
                                      }
                                      aria-label={t('shapeShadowAria', { name: shape.name })}
                                      data-testid={`pptx-edit-shape-shadow-${activeNumber}-${shape.sourceIndex}`}
                                      className={selectClass}
                                    >
                                      {SHAPE_SHADOW_OPTIONS.map((option) => (
                                        <option key={option.value} value={option.value}>
                                          {t(option.labelKey)}
                                        </option>
                                      ))}
                                    </NativeSelect>
                                  </label>
                                  <label className="inline-flex items-center gap-1">
                                    <span>{t('shapeOpacity')}</span>
                                    <NativeSelect
                                      value={state.opacity}
                                      onChange={(event) =>
                                        patchShapeDraft(shape, {
                                          opacity: Number(event.target.value),
                                        })
                                      }
                                      aria-label={t('shapeOpacityAria', { name: shape.name })}
                                      data-testid={`pptx-edit-shape-opacity-${activeNumber}-${shape.sourceIndex}`}
                                      className={selectClass}
                                    >
                                      {[...new Set(opacityOptions)].map((option) => (
                                        <option key={option} value={option}>
                                          {t('opacityValue', { value: option })}
                                        </option>
                                      ))}
                                    </NativeSelect>
                                  </label>
                                  <label className="inline-flex items-center gap-1">
                                    <span>{t('shapeRotation')}</span>
                                    <Input
                                      type="number"
                                      min={-360}
                                      max={360}
                                      step={5}
                                      value={Math.round(state.rotation)}
                                      onChange={(event) => {
                                        const next = Number(event.target.value)
                                        if (!Number.isFinite(next)) return
                                        const rotation = Math.min(360, Math.max(-360, next))
                                        patchShapeDraft(shape, {
                                          rotation: Math.round(rotation * 10) / 10,
                                        })
                                      }}
                                      aria-label={t('shapeRotationAria', { name: shape.name })}
                                      data-testid={`pptx-edit-shape-rotation-${activeNumber}-${shape.sourceIndex}`}
                                      className="h-7 w-14 rounded-md border border-line-container bg-background px-1.5 text-right tabular-nums text-label text-foreground outline-none focus-visible:border-line-focus"
                                    />
                                    <span>°</span>
                                  </label>
                                  <Button
                                    variant={state.flipH ? 'default' : 'outline'}
                                    size="xs"
                                    onClick={() => patchShapeDraft(shape, { flipH: !state.flipH })}
                                    aria-label={`${shape.name} ${t('flipHorizontal')}`}
                                    data-testid={`pptx-edit-shape-flip-h-${activeNumber}-${shape.sourceIndex}`}
                                  >
                                    {t('flipHorizontal')}
                                  </Button>
                                  <Button
                                    variant={state.flipV ? 'default' : 'outline'}
                                    size="xs"
                                    onClick={() => patchShapeDraft(shape, { flipV: !state.flipV })}
                                    aria-label={`${shape.name} ${t('flipVertical')}`}
                                    data-testid={`pptx-edit-shape-flip-v-${activeNumber}-${shape.sourceIndex}`}
                                  >
                                    {t('flipVertical')}
                                  </Button>
                                </div>
                                <div className="mb-2 flex flex-wrap items-center gap-1.5 text-size-badge text-muted-foreground">
                                  <span className="shrink-0 font-medium text-foreground">
                                    {t('positionAndSize')}
                                  </span>
                                  {GEOMETRY_FIELDS.map((field) => (
                                    <label
                                      key={field.key}
                                      data-tooltip={t('geometryPercentTitle', {
                                        label: t(field.ariaKey),
                                      })}
                                      className="inline-flex h-7 cursor-text items-center gap-1 rounded-md border border-line-container bg-background px-1.5 hover:bg-muted"
                                    >
                                      <span>{t(field.labelKey)}</span>
                                      <Input
                                        type="number"
                                        min={field.key === 'w' || field.key === 'h' ? 1 : 0}
                                        max={100}
                                        step={1}
                                        value={Math.round(box[field.key] * 100)}
                                        onChange={(event) => {
                                          const next = Number(event.target.value)
                                          if (Number.isFinite(next)) {
                                            setShapeBox(shape, field.key, next)
                                          }
                                        }}
                                        aria-label={`${shape.name} ${t(field.ariaKey)}`}
                                        data-testid={`pptx-edit-shape-geometry-${field.key}-${activeNumber}-${shape.sourceIndex}`}
                                        className="h-5 w-10 bg-transparent text-right tabular-nums text-label text-foreground outline-none"
                                      />
                                      <span>%</span>
                                    </label>
                                  ))}
                                  <Button
                                    variant="ghost"
                                    size="sm"
                                    aria-pressed={aspectLockedShapes[shape.id] === true}
                                    onClick={() =>
                                      setAspectLockedShapes((prev) => ({
                                        ...prev,
                                        [shape.id]: !prev[shape.id],
                                      }))
                                    }
                                    data-testid={`pptx-edit-shape-aspect-lock-${activeNumber}-${shape.sourceIndex}`}
                                  >
                                    <Lock className="h-3.5 w-3.5" />
                                    {t('lockAspect')}
                                  </Button>
                                </div>
                                <div className="mb-2 flex flex-wrap items-center gap-1">
                                  <Tooltip content={t('copyStyleTitle')}>
                                    <Button
                                      variant="ghost"
                                      size="sm"
                                      onClick={() => {
                                        setCopiedShapeStyle({
                                          fill: state.fill,
                                          fillGradient: state.fillGradient,
                                          line: state.line,
                                          lineWidth: state.lineWidth,
                                          lineDash: state.lineDash,
                                          lineHead: state.lineHead,
                                          lineTail: state.lineTail,
                                          shadow: state.shadow,
                                          opacity: state.opacity,
                                        })
                                        toast.success(t('styleCopied'))
                                      }}
                                      data-testid={`pptx-edit-shape-copy-style-${activeNumber}-${shape.sourceIndex}`}
                                    >
                                      <Copy className="h-3.5 w-3.5" />
                                      {t('copyStyle')}
                                    </Button>
                                  </Tooltip>
                                  <Tooltip content={t('pasteStyleTitle')}>
                                    <span className="inline-flex">
                                      <Button
                                        variant="ghost"
                                        size="sm"
                                        disabled={!copiedShapeStyle}
                                        onClick={() => {
                                          if (!copiedShapeStyle) return
                                          patchShapeDraft(shape, { ...copiedShapeStyle })
                                        }}
                                        data-testid={`pptx-edit-shape-paste-style-${activeNumber}-${shape.sourceIndex}`}
                                      >
                                        <ClipboardPaste className="h-3.5 w-3.5" />
                                        {t('pasteStyle')}
                                      </Button>
                                    </span>
                                  </Tooltip>
                                </div>
                                <div className="mb-2 flex flex-wrap items-center gap-1.5 text-size-badge text-muted-foreground">
                                  <label className="inline-flex min-w-0 flex-1 items-center gap-1">
                                    <span className="shrink-0">{t('shapeLink')}</span>
                                    <Input
                                      type="text"
                                      inputMode="url"
                                      value={state.hyperlink}
                                      onChange={(event) =>
                                        patchShapeDraft(shape, { hyperlink: event.target.value })
                                      }
                                      placeholder={t('shapeLinkPlaceholder')}
                                      aria-label={t('shapeLinkAria', { name: shape.name })}
                                      data-testid={`pptx-edit-shape-link-${activeNumber}-${shape.sourceIndex}`}
                                      className="h-7 min-w-[180px] flex-1 rounded-md border border-line-container bg-background px-2 text-label text-foreground outline-none focus-visible:border-line-focus"
                                    />
                                  </label>
                                </div>
                                <div className="flex flex-wrap items-center gap-1.5 text-size-badge text-muted-foreground">
                                  <label className="inline-flex items-center gap-1">
                                    <span>{t('shapeAlign')}</span>
                                    <NativeSelect
                                      value=""
                                      onChange={(event) => {
                                        const target = event.target.value
                                        if (
                                          target === 'left' ||
                                          target === 'center' ||
                                          target === 'right' ||
                                          target === 'top' ||
                                          target === 'middle' ||
                                          target === 'bottom'
                                        ) {
                                          alignShape(shape, target)
                                        }
                                      }}
                                      aria-label={t('shapeAlignAria', { name: shape.name })}
                                      data-testid={`pptx-edit-shape-align-${activeNumber}-${shape.sourceIndex}`}
                                      className={selectClass}
                                    >
                                      <option value="">{t('alignToSlide')}</option>
                                      <option value="left">{t('alignLeftEdge')}</option>
                                      <option value="center">{t('alignCenterH')}</option>
                                      <option value="right">{t('alignRightEdge')}</option>
                                      <option value="top">{t('alignTopEdge')}</option>
                                      <option value="middle">{t('alignMiddleV')}</option>
                                      <option value="bottom">{t('alignBottomEdge')}</option>
                                    </NativeSelect>
                                  </label>
                                  {!shape.added ? (
                                    <div className="flex items-center gap-1">
                                      <span>{t('shapeLayer')}</span>
                                      <Button
                                        variant={state.layer === 'front' ? 'default' : 'outline'}
                                        size="xs"
                                        onClick={() => patchShapeDraft(shape, { layer: 'front' })}
                                        data-testid={`pptx-edit-shape-front-${activeNumber}-${shape.sourceIndex}`}
                                      >
                                        <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
                                        {t('bringToFront')}
                                      </Button>
                                      <Button
                                        variant={state.layer === 'back' ? 'default' : 'outline'}
                                        size="xs"
                                        onClick={() => patchShapeDraft(shape, { layer: 'back' })}
                                        data-testid={`pptx-edit-shape-back-${activeNumber}-${shape.sourceIndex}`}
                                      >
                                        <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
                                        {t('sendToBack')}
                                      </Button>
                                    </div>
                                  ) : null}
                                </div>
                              </div>
                            )
                          })}
                        </div>
                      ) : null}
                      {active.images.map((image) => {
                        const currentSrc = imageDrafts[image.id] ?? image.src
                        const boxDraft = imageBoxDrafts[image.id]
                        const box = boxDraft ?? image.box
                        const imageState = imageStateOf(image)
                        const srcModified = !image.added && currentSrc !== image.patchSrc
                        const boxModified =
                          !image.added && boxDraft !== undefined && !sameBox(boxDraft, image.box)
                        const rotationModified =
                          !image.added && Math.abs(imageState.rotation - image.rotation) > 0.01
                        const cropModified = !image.added && !sameCrop(imageState.crop, image.crop)
                        const layerModified = !image.added && Boolean(imageState.layer)
                        const linkModified =
                          !image.added && imageState.hyperlink.trim() !== (image.hyperlink ?? '')
                        const modified =
                          srcModified ||
                          boxModified ||
                          rotationModified ||
                          cropModified ||
                          layerModified ||
                          linkModified
                        return (
                          <div
                            key={image.id}
                            data-testid={`pptx-edit-image-${activeNumber}-${image.sourceIndex}`}
                            className="rounded-lg bg-muted-soft p-3"
                          >
                            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                              <div className="flex min-w-0 items-center gap-2 text-label">
                                <img
                                  src={currentSrc}
                                  alt={image.name}
                                  data-testid={`pptx-edit-image-preview-${activeNumber}-${image.sourceIndex}`}
                                  className="h-12 w-20 shrink-0 rounded bg-muted object-contain"
                                />
                                <span className="truncate font-medium text-foreground">
                                  {image.name}
                                </span>
                                {image.added ? (
                                  <span className="shrink-0 rounded-md bg-muted-soft px-1.5 py-0.5 text-size-badge text-foreground">
                                    {t('addedLabel')}
                                  </span>
                                ) : modified ? (
                                  <span className="shrink-0 rounded-md bg-muted-soft px-1.5 py-0.5 text-size-badge text-foreground">
                                    {t('modifiedLabel')}
                                  </span>
                                ) : null}
                              </div>
                              <div className="flex shrink-0 items-center gap-1">
                                {modified && !image.added ? (
                                  <Button
                                    variant="ghost"
                                    size="xs"
                                    onClick={() => resetImage(image)}
                                    aria-label={t('restoreImageAria', { name: image.name })}
                                    data-testid={`pptx-edit-image-reset-${activeNumber}-${image.sourceIndex}`}
                                  >
                                    <RotateCcw className="h-3.5 w-3.5" />
                                    {t('restoreOriginalImage')}
                                  </Button>
                                ) : null}
                                <Button
                                  variant="ghost"
                                  size="xs"
                                  onClick={() => chooseReplaceImage(image)}
                                  aria-label={t('replaceImageAria', { name: image.name })}
                                  data-testid={`pptx-edit-image-replace-${activeNumber}-${image.sourceIndex}`}
                                >
                                  {t('replaceImage')}
                                </Button>
                                <Tooltip content={t('duplicateBlock')}>
                                  <Button
                                    variant="ghost"
                                    size="icon-xs"
                                    onClick={() => duplicateImage(image)}
                                    aria-label={t('duplicateBlock')}
                                    data-testid={`pptx-edit-image-duplicate-${activeNumber}-${image.sourceIndex}`}
                                    className="text-muted-foreground hover:text-foreground"
                                  >
                                    <Copy className="h-3.5 w-3.5" />
                                  </Button>
                                </Tooltip>
                                <Button
                                  variant="ghost"
                                  size="icon-xs"
                                  onClick={() => deleteImage(image)}
                                  aria-label={t('deleteImageAria', { name: image.name })}
                                  data-testid={`pptx-edit-image-delete-${activeNumber}-${image.sourceIndex}`}
                                  className="text-muted-foreground hover:text-destructive"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </Button>
                              </div>
                            </div>
                            <div className="flex flex-wrap items-center gap-1.5 text-size-badge text-muted-foreground">
                              <span className="shrink-0 font-medium text-foreground">
                                {t('positionAndSize')}
                              </span>
                              {GEOMETRY_FIELDS.map((field) => (
                                <label
                                  key={field.key}
                                  data-tooltip={t('geometryPercentTitle', {
                                    label: t(field.ariaKey),
                                  })}
                                  className="inline-flex h-7 cursor-text items-center gap-1 rounded-md border border-line-container bg-background px-1.5 hover:bg-muted"
                                >
                                  <span>{t(field.labelKey)}</span>
                                  <Input
                                    type="number"
                                    min={field.key === 'w' || field.key === 'h' ? 1 : 0}
                                    max={100}
                                    step={1}
                                    value={Math.round(box[field.key] * 100)}
                                    onChange={(event) => {
                                      const next = Number(event.target.value)
                                      if (Number.isFinite(next)) {
                                        setImageBox(image, field.key, next)
                                      }
                                    }}
                                    aria-label={`${image.name} ${t(field.ariaKey)}`}
                                    data-testid={`pptx-edit-image-geometry-${field.key}-${activeNumber}-${image.sourceIndex}`}
                                    className="h-5 w-10 bg-transparent text-right tabular-nums text-label text-foreground outline-none"
                                  />
                                  <span>%</span>
                                </label>
                              ))}
                              <Button
                                variant="ghost"
                                size="sm"
                                aria-pressed={aspectLockedImages[image.id] === true}
                                onClick={() =>
                                  setAspectLockedImages((prev) => ({
                                    ...prev,
                                    [image.id]: !prev[image.id],
                                  }))
                                }
                                data-testid={`pptx-edit-image-aspect-lock-${activeNumber}-${image.sourceIndex}`}
                              >
                                <Lock className="h-3.5 w-3.5" />
                                {t('lockAspect')}
                              </Button>
                            </div>
                            <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-size-badge text-muted-foreground">
                              <label className="inline-flex min-w-0 flex-1 items-center gap-1">
                                <span className="shrink-0">{t('shapeLink')}</span>
                                <Input
                                  type="text"
                                  inputMode="url"
                                  value={imageState.hyperlink}
                                  onChange={(event) =>
                                    patchImageDraft(image, { hyperlink: event.target.value })
                                  }
                                  placeholder={t('shapeLinkPlaceholder')}
                                  aria-label={t('shapeLinkAria', { name: image.name })}
                                  data-testid={`pptx-edit-image-link-${activeNumber}-${image.sourceIndex}`}
                                  className="h-7 min-w-[180px] flex-1 rounded-md border border-line-container bg-background px-2 text-label text-foreground outline-none focus-visible:border-line-focus"
                                />
                              </label>
                            </div>
                            <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-size-badge text-muted-foreground">
                              <label
                                data-tooltip={t('imageRotationTitle')}
                                className="inline-flex h-7 cursor-text items-center gap-1 rounded-md border border-line-container bg-background px-1.5 hover:bg-muted"
                              >
                                <span>{t('shapeRotation')}</span>
                                <Input
                                  type="number"
                                  min={-360}
                                  max={360}
                                  step={1}
                                  value={Math.round(imageState.rotation)}
                                  onChange={(event) => {
                                    const next = Number(event.target.value)
                                    if (Number.isFinite(next)) setImageRotation(image, next)
                                  }}
                                  aria-label={t('shapeRotationAria', { name: image.name })}
                                  data-testid={`pptx-edit-image-rotation-${activeNumber}-${image.sourceIndex}`}
                                  className="h-5 w-12 bg-transparent text-right tabular-nums text-label text-foreground outline-none"
                                />
                                <span>°</span>
                              </label>
                              {(
                                [
                                  ['left', t('cropLeft')],
                                  ['top', t('cropTop')],
                                  ['right', t('cropRight')],
                                  ['bottom', t('cropBottom')],
                                ] as const
                              ).map(([side, label]) => (
                                <label
                                  key={side}
                                  data-tooltip={t('cropPercentTitle', { label })}
                                  className="inline-flex h-7 cursor-text items-center gap-1 rounded-md border border-line-container bg-background px-1.5 hover:bg-muted"
                                >
                                  <span>{label}</span>
                                  <Input
                                    type="number"
                                    min={0}
                                    max={98}
                                    step={1}
                                    value={Math.round(imageState.crop[side] * 100)}
                                    onChange={(event) => {
                                      const next = Number(event.target.value)
                                      if (Number.isFinite(next)) setImageCropSide(image, side, next)
                                    }}
                                    aria-label={`${image.name} ${label}`}
                                    data-testid={`pptx-edit-image-crop-${side}-${activeNumber}-${image.sourceIndex}`}
                                    className="h-5 w-10 bg-transparent text-right tabular-nums text-label text-foreground outline-none"
                                  />
                                  <span>%</span>
                                </label>
                              ))}
                              {!image.added ? (
                                <div className="inline-flex items-center gap-1">
                                  <Button
                                    variant={imageState.layer === 'front' ? 'default' : 'outline'}
                                    size="xs"
                                    onClick={() => patchImageDraft(image, { layer: 'front' })}
                                    data-testid={`pptx-edit-image-front-${activeNumber}-${image.sourceIndex}`}
                                  >
                                    <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
                                    {t('bringToFront')}
                                  </Button>
                                  <Button
                                    variant={imageState.layer === 'back' ? 'default' : 'outline'}
                                    size="xs"
                                    onClick={() => patchImageDraft(image, { layer: 'back' })}
                                    data-testid={`pptx-edit-image-back-${activeNumber}-${image.sourceIndex}`}
                                  >
                                    <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
                                    {t('sendToBack')}
                                  </Button>
                                </div>
                              ) : null}
                            </div>
                          </div>
                        )
                      })}
                      {active.blocks.map((block) => {
                        const current = drafts[block.id] ?? block.text
                        const style = styleDrafts[block.id] ?? block.style
                        const styleModified = stylePatchOf(block.style, style) !== null
                        const boxDraft = boxDrafts[block.id]
                        const box = boxDraft ?? displayBoxOf(block, active)
                        const boxModified =
                          !block.added && boxDraft ? !sameBox(boxDraft, block.box) : false
                        const linkDraft = blockLinkDrafts[block.id]
                        const link = linkDraft ?? block.hyperlink ?? ''
                        const linkModified =
                          linkDraft !== undefined && link.trim() !== (block.hyperlink ?? '')
                        const modified =
                          current !== block.text || styleModified || boxModified || linkModified
                        const canAdjustBox = !active.blank || Boolean(block.added)
                        const canEditLink = !active.blank || Boolean(block.added)
                        const lines = Math.min(12, Math.max(2, current.split('\n').length + 1))
                        const sizeValue = Number.isInteger(style.fontSizePt)
                          ? style.fontSizePt
                          : Math.round(style.fontSizePt * 10) / 10
                        const sizeOptions = FONT_SIZE_OPTIONS.includes(sizeValue)
                          ? FONT_SIZE_OPTIONS
                          : [...FONT_SIZE_OPTIONS, sizeValue].sort((a, b) => a - b)
                        const canDeleteBlock = !(active.blank && !block.added)
                        return (
                          <div
                            key={block.id}
                            data-testid={`pptx-edit-block-${activeNumber}-${block.sourceIndex}`}
                            className="rounded-lg bg-muted-soft p-3"
                          >
                            <div className="mb-1.5 flex items-center justify-between gap-2">
                              <div className="flex min-w-0 items-center gap-1.5 text-label">
                                <span className="truncate font-medium text-foreground">
                                  {block.name}
                                </span>
                                <span className="shrink-0 text-size-badge text-muted-foreground">
                                  {t('paragraphCount', { count: block.paragraphCount })}
                                </span>
                                {block.added ? (
                                  <span className="shrink-0 rounded-md bg-muted-soft px-1.5 py-0.5 text-size-badge text-foreground">
                                    {t('addedLabel')}
                                  </span>
                                ) : modified ? (
                                  <span className="shrink-0 rounded-md bg-muted-soft px-1.5 py-0.5 text-size-badge text-foreground">
                                    {t('modifiedLabel')}
                                  </span>
                                ) : null}
                              </div>
                              <div className="flex shrink-0 items-center gap-1">
                                {modified ? (
                                  <Button
                                    variant="ghost"
                                    size="sm"
                                    onClick={() => resetBlock(block)}
                                    aria-label={t('restoreBlockAria', { name: block.name })}
                                  >
                                    <RotateCcw className="h-3.5 w-3.5" />
                                    {block.added ? t('restoreDefault') : t('restoreText')}
                                  </Button>
                                ) : null}
                                {canDeleteBlock ? (
                                  <Tooltip content={t('deleteTextBox')}>
                                    <Button
                                      variant="ghost"
                                      size="icon-xs"
                                      onClick={() => deleteBlock(block)}
                                      aria-label={t('deleteBlockAria', { name: block.name })}
                                      data-testid={`pptx-edit-delete-block-${activeNumber}-${block.sourceIndex}`}
                                      className="text-muted-foreground hover:text-destructive"
                                    >
                                      <Trash2 className="h-3.5 w-3.5" />
                                    </Button>
                                  </Tooltip>
                                ) : null}
                              </div>
                            </div>
                            <div className="mb-1.5 flex flex-wrap items-center gap-1">
                              <NativeSelect
                                value={sizeValue}
                                onChange={(event) =>
                                  setBlockStyle(block, { fontSizePt: Number(event.target.value) })
                                }
                                aria-label={t('fontSizeAria', { name: block.name })}
                                data-tooltip={t('fontSizeTitle')}
                                data-testid={`pptx-edit-fontsize-${activeNumber}-${block.sourceIndex}`}
                                className="h-7 rounded-md border border-line-container bg-background px-1.5 text-label text-foreground outline-none focus-visible:border-line-focus"
                              >
                                {sizeOptions.map((size) => (
                                  <option key={size} value={size}>
                                    {t('fontSizeValue', { size })}
                                  </option>
                                ))}
                              </NativeSelect>
                              <NativeSelect
                                value={style.fontFamily}
                                onChange={(event) =>
                                  setBlockStyle(block, { fontFamily: event.target.value })
                                }
                                aria-label={t('fontAria', { name: block.name })}
                                data-tooltip={t('fontTitle')}
                                data-testid={`pptx-edit-fontfamily-${activeNumber}-${block.sourceIndex}`}
                                className="h-7 max-w-[7.5rem] rounded-md border border-line-container bg-background px-1.5 text-label text-foreground outline-none focus-visible:border-line-focus"
                              >
                                {style.fontFamily &&
                                !FONT_FAMILY_OPTIONS.some(
                                  (item) => item.value === style.fontFamily,
                                ) ? (
                                  <option value={style.fontFamily}>{style.fontFamily}</option>
                                ) : null}
                                {FONT_FAMILY_OPTIONS.map((item) => (
                                  <option key={item.value} value={item.value}>
                                    {t(item.labelKey)}
                                  </option>
                                ))}
                              </NativeSelect>
                              <NativeSelect
                                value={style.letterSpacingPt}
                                onChange={(event) =>
                                  setBlockStyle(block, {
                                    letterSpacingPt: Number(event.target.value),
                                  })
                                }
                                aria-label={t('letterSpacingFieldAria', { name: block.name })}
                                data-tooltip={t('letterSpacingTitle')}
                                data-testid={`pptx-edit-letterspacing-${activeNumber}-${block.sourceIndex}`}
                                className="h-7 rounded-md border border-line-container bg-background px-1.5 text-label text-foreground outline-none focus-visible:border-line-focus"
                              >
                                {!LETTER_SPACING_OPTIONS.some(
                                  (item) => item.value === style.letterSpacingPt,
                                ) ? (
                                  <option value={style.letterSpacingPt}>
                                    {style.letterSpacingPt > 0
                                      ? t('spacingWide', { value: style.letterSpacingPt })
                                      : t('spacingTight', {
                                          value: Math.abs(style.letterSpacingPt),
                                        })}
                                  </option>
                                ) : null}
                                {LETTER_SPACING_OPTIONS.map((item) => (
                                  <option key={item.value} value={item.value}>
                                    {t(item.labelKey)}
                                  </option>
                                ))}
                              </NativeSelect>
                              <span
                                className="mx-0.5 h-4 w-px shrink-0 bg-line-container"
                                aria-hidden="true"
                              />
                              <Button
                                variant="ghost"
                                size="icon-xs"
                                onClick={() => setBlockStyle(block, { bold: !style.bold })}
                                aria-label={t('boldAria', { name: block.name })}
                                aria-pressed={style.bold}
                                data-tooltip={t('boldTitle')}
                                data-testid={`pptx-edit-bold-${activeNumber}-${block.sourceIndex}`}
                                className={toggleButtonClass(style.bold)}
                              >
                                <Bold className="h-3.5 w-3.5" />
                              </Button>
                              <Button
                                variant="ghost"
                                size="icon-xs"
                                onClick={() => setBlockStyle(block, { italic: !style.italic })}
                                aria-label={t('italicAria', { name: block.name })}
                                aria-pressed={style.italic}
                                data-tooltip={t('italicTitle')}
                                data-testid={`pptx-edit-italic-${activeNumber}-${block.sourceIndex}`}
                                className={toggleButtonClass(style.italic)}
                              >
                                <Italic className="h-3.5 w-3.5" />
                              </Button>
                              <Button
                                variant="ghost"
                                size="icon-xs"
                                onClick={() =>
                                  setBlockStyle(block, { underline: !style.underline })
                                }
                                aria-label={t('underlineAria', { name: block.name })}
                                aria-pressed={style.underline}
                                data-tooltip={t('underlineTitle')}
                                data-testid={`pptx-edit-underline-${activeNumber}-${block.sourceIndex}`}
                                className={toggleButtonClass(style.underline)}
                              >
                                <Underline className="h-3.5 w-3.5" />
                              </Button>
                              <Button
                                variant="ghost"
                                size="icon-xs"
                                onClick={() => setBlockStyle(block, { strike: !style.strike })}
                                aria-label={t('strikeAria', { name: block.name })}
                                aria-pressed={style.strike}
                                data-testid={`pptx-edit-strike-${activeNumber}-${block.sourceIndex}`}
                                className={toggleButtonClass(style.strike)}
                              >
                                <Strikethrough className="h-3.5 w-3.5" />
                              </Button>
                              <span
                                className="mx-0.5 h-4 w-px shrink-0 bg-line-container"
                                aria-hidden="true"
                              />
                              {ALIGN_OPTIONS.map((item) => (
                                <Button
                                  key={item.value}
                                  variant="ghost"
                                  size="icon-xs"
                                  onClick={() => setBlockStyle(block, { align: item.value })}
                                  aria-label={`${block.name} ${t(item.labelKey)}`}
                                  aria-pressed={style.align === item.value}
                                  data-tooltip={t(item.labelKey)}
                                  data-testid={`pptx-edit-align-${item.value}-${activeNumber}-${block.sourceIndex}`}
                                  className={toggleButtonClass(style.align === item.value)}
                                >
                                  {alignIconOf(item.value)}
                                </Button>
                              ))}
                              <span
                                className="mx-0.5 h-4 w-px shrink-0 bg-line-container"
                                aria-hidden="true"
                              />
                              <label className="inline-flex h-7 cursor-pointer items-center gap-1 rounded-md border border-line-container bg-background px-1.5 text-size-badge text-muted-foreground hover:bg-muted">
                                <Input
                                  type="color"
                                  value={safeHexColor(style.color)}
                                  onChange={(event) =>
                                    setBlockStyle(block, {
                                      color: event.target.value.toUpperCase(),
                                    })
                                  }
                                  aria-label={t('textColorAria', { name: block.name })}
                                  data-tooltip={t('textColorTitle')}
                                  data-testid={`pptx-edit-color-${activeNumber}-${block.sourceIndex}`}
                                  className="inline-block h-4 w-4 cursor-pointer rounded-none border-0 bg-transparent p-0 shadow-none"
                                />
                                {t('textColorShort')}
                              </label>
                              <NativeSelect
                                value={style.highlight ?? ''}
                                onChange={(event) =>
                                  setBlockStyle(block, {
                                    highlight: event.target.value
                                      ? event.target.value.toUpperCase()
                                      : null,
                                  })
                                }
                                aria-label={t('highlightAria', { name: block.name })}
                                data-tooltip={t('highlightTitle')}
                                data-testid={`pptx-edit-highlight-${activeNumber}-${block.sourceIndex}`}
                                className="h-7 rounded-md border border-line-container bg-background px-1.5 text-label text-foreground outline-none focus-visible:border-line-focus"
                              >
                                {HIGHLIGHT_OPTIONS.map((option) => (
                                  <option key={option.value} value={option.value}>
                                    {t(option.labelKey)}
                                  </option>
                                ))}
                              </NativeSelect>
                              {style.highlight ? (
                                <Button
                                  variant="ghost"
                                  size="icon-xs"
                                  onClick={() => setBlockStyle(block, { highlight: null })}
                                  aria-label={t('clearHighlightAria', { name: block.name })}
                                  data-tooltip={t('clearHighlight')}
                                  data-testid={`pptx-edit-highlight-clear-${activeNumber}-${block.sourceIndex}`}
                                >
                                  <X className="h-3.5 w-3.5" />
                                </Button>
                              ) : null}
                              <span
                                className="mx-0.5 h-4 w-px shrink-0 bg-line-container"
                                aria-hidden="true"
                              />
                              <NativeSelect
                                value={style.lineSpacing}
                                onChange={(event) =>
                                  setBlockStyle(block, {
                                    lineSpacing: Number(event.target.value),
                                  })
                                }
                                aria-label={t('lineSpacingAria', { name: block.name })}
                                data-tooltip={t('lineSpacing')}
                                data-testid={`pptx-edit-linespacing-${activeNumber}-${block.sourceIndex}`}
                                className="h-7 rounded-md border border-line-container bg-background px-1.5 text-label text-foreground outline-none focus-visible:border-line-focus"
                              >
                                {[100, 115, 150, 200].map((spacing) => (
                                  <option key={spacing} value={spacing}>
                                    {`${(spacing / 100).toFixed(spacing % 100 === 0 ? 1 : 2)}×`}
                                  </option>
                                ))}
                              </NativeSelect>
                              <NativeSelect
                                value={style.bullet}
                                onChange={(event) =>
                                  setBlockStyle(block, {
                                    bullet: event.target.value as PptxBulletStyle,
                                  })
                                }
                                aria-label={t('bulletAria', { name: block.name })}
                                data-tooltip={t('bullet')}
                                data-testid={`pptx-edit-bullet-${activeNumber}-${block.sourceIndex}`}
                                className="h-7 rounded-md border border-line-container bg-background px-1.5 text-label text-foreground outline-none focus-visible:border-line-focus"
                              >
                                <option value="none">{t('bulletNone')}</option>
                                <option value="dot">{t('bulletDot')}</option>
                                <option value="dash">{t('bulletDash')}</option>
                              </NativeSelect>
                              <NativeSelect
                                value={style.verticalAlign}
                                onChange={(event) =>
                                  setBlockStyle(block, {
                                    verticalAlign: event.target.value as PptxVerticalAlign,
                                  })
                                }
                                aria-label={t('verticalAlignAria', { name: block.name })}
                                data-tooltip={t('verticalAlign')}
                                data-testid={`pptx-edit-valign-${activeNumber}-${block.sourceIndex}`}
                                className="h-7 rounded-md border border-line-container bg-background px-1.5 text-label text-foreground outline-none focus-visible:border-line-focus"
                              >
                                {VERTICAL_ALIGN_OPTIONS.map((option) => (
                                  <option key={option.value} value={option.value}>
                                    {t(option.labelKey)}
                                  </option>
                                ))}
                              </NativeSelect>
                            </div>
                            <div className="mb-1.5 flex flex-wrap items-center gap-1">
                              <Tooltip content={t('copyStyleTitle')}>
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => {
                                    setCopiedTextStyle({ ...style })
                                    toast.success(t('styleCopied'))
                                  }}
                                  data-testid={`pptx-edit-copy-style-${activeNumber}-${block.sourceIndex}`}
                                >
                                  <Copy className="h-3.5 w-3.5" />
                                  {t('copyStyle')}
                                </Button>
                              </Tooltip>
                              <Tooltip content={t('pasteStyleTitle')}>
                                <span className="inline-flex">
                                  <Button
                                    variant="ghost"
                                    size="sm"
                                    disabled={!copiedTextStyle}
                                    onClick={() => {
                                      if (!copiedTextStyle) return
                                      setBlockStyle(block, { ...copiedTextStyle })
                                    }}
                                    data-testid={`pptx-edit-paste-style-${activeNumber}-${block.sourceIndex}`}
                                  >
                                    <ClipboardPaste className="h-3.5 w-3.5" />
                                    {t('pasteStyle')}
                                  </Button>
                                </span>
                              </Tooltip>
                              <Tooltip content={t('duplicateBlockTitle')}>
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => duplicateBlock(block)}
                                  data-testid={`pptx-edit-duplicate-block-${activeNumber}-${block.sourceIndex}`}
                                >
                                  <Copy className="h-3.5 w-3.5" />
                                  {t('duplicateBlock')}
                                </Button>
                              </Tooltip>
                            </div>
                            {canAdjustBox ? (
                              <div className="mb-2 flex flex-wrap items-center gap-1.5 text-size-badge text-muted-foreground">
                                <span className="shrink-0 font-medium text-foreground">
                                  {t('positionAndSize')}
                                </span>
                                {GEOMETRY_FIELDS.map((field) => (
                                  <label
                                    key={field.key}
                                    data-tooltip={t('geometryPercentTitle', {
                                      label: t(field.ariaKey),
                                    })}
                                    className="inline-flex h-7 cursor-text items-center gap-1 rounded-md border border-line-container bg-background px-1.5 hover:bg-muted"
                                  >
                                    <span>{t(field.labelKey)}</span>
                                    <Input
                                      type="number"
                                      min={field.key === 'w' || field.key === 'h' ? 1 : 0}
                                      max={100}
                                      step={1}
                                      value={Math.round(box[field.key] * 100)}
                                      onChange={(event) => {
                                        const next = Number(event.target.value)
                                        if (Number.isFinite(next)) {
                                          setBlockBox(block, field.key, next)
                                        }
                                      }}
                                      aria-label={`${block.name} ${t(field.ariaKey)}`}
                                      data-testid={`pptx-edit-geometry-${field.key}-${activeNumber}-${block.sourceIndex}`}
                                      className="h-5 w-10 bg-transparent text-right tabular-nums text-label text-foreground outline-none"
                                    />
                                    <span>%</span>
                                  </label>
                                ))}
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  aria-pressed={aspectLockedBlocks[block.id] === true}
                                  onClick={() =>
                                    setAspectLockedBlocks((prev) => ({
                                      ...prev,
                                      [block.id]: !prev[block.id],
                                    }))
                                  }
                                  data-testid={`pptx-edit-aspect-lock-${activeNumber}-${block.sourceIndex}`}
                                >
                                  <Lock className="h-3.5 w-3.5" />
                                  {t('lockAspect')}
                                </Button>
                              </div>
                            ) : null}
                            {canEditLink ? (
                              <div className="mb-2 flex flex-wrap items-center gap-1.5 text-size-badge text-muted-foreground">
                                <label className="inline-flex min-w-0 flex-1 items-center gap-1">
                                  <span className="shrink-0">{t('shapeLink')}</span>
                                  <Input
                                    type="text"
                                    inputMode="url"
                                    value={link}
                                    onChange={(event) => setBlockLink(block, event.target.value)}
                                    placeholder={t('shapeLinkPlaceholder')}
                                    aria-label={t('shapeLinkAria', { name: block.name })}
                                    data-testid={`pptx-edit-text-link-${activeNumber}-${block.sourceIndex}`}
                                    className="h-7 min-w-[180px] flex-1 rounded-md border border-line-container bg-background px-2 text-label text-foreground outline-none focus-visible:border-line-focus"
                                  />
                                </label>
                              </div>
                            ) : null}
                            {!block.added ? (
                              <div className="mb-2 flex flex-wrap items-center gap-1.5 text-size-badge text-muted-foreground">
                                <label className="inline-flex min-w-0 flex-1 items-center gap-1">
                                  <span className="shrink-0">{t('textAutoFitLabel')}</span>
                                  <NativeSelect
                                    aria-label={t('textAutoFitAria', { name: block.name })}
                                    value={autoFitDrafts[block.id] ?? block.autoFit ?? 'none'}
                                    onChange={(event) =>
                                      setAutoFitDrafts((prev) => ({
                                        ...prev,
                                        [block.id]: event.target.value as PptxTextAutoFit,
                                      }))
                                    }
                                    data-testid={`pptx-edit-autofit-${activeNumber}-${block.sourceIndex}`}
                                    className="h-7 min-w-[150px] flex-1 rounded-md border border-line-container bg-background px-1.5 text-label text-foreground outline-none"
                                  >
                                    <option value="none">{t('textAutoFitNone')}</option>
                                    <option value="shrink">{t('textAutoFitShrink')}</option>
                                    <option value="shape">{t('textAutoFitShape')}</option>
                                  </NativeSelect>
                                </label>
                              </div>
                            ) : null}
                            <Textarea
                              value={current}
                              onChange={(event) => setDraft(block.id, event.target.value)}
                              rows={lines}
                              aria-label={t('textAria', { number: activeNumber, name: block.name })}
                              placeholder={t('textPlaceholder')}
                              data-testid={`pptx-edit-textarea-${activeNumber}-${block.sourceIndex}`}
                              className="min-h-20 resize-y font-sans text-body leading-6"
                            />
                          </div>
                        )
                      })}

                      {active.tables.map((table) => {
                        const tableSelection = tableSelections[table.id] ?? { row: 0, col: 0 }
                        const selectedRow = Math.max(
                          0,
                          Math.min(table.rowCount - 1, tableSelection.row),
                        )
                        const selectedCol = Math.max(
                          0,
                          Math.min(table.colCount - 1, tableSelection.col),
                        )
                        const selectedCell =
                          table.cells.find(
                            (cell) => cell.row === selectedRow && cell.col === selectedCol,
                          ) ?? null
                        const selectedCellStyle = selectedCell
                          ? (cellStyleDrafts[selectedCell.id] ?? selectedCell.style)
                          : null
                        const coveredCells = new Set<string>()
                        const mergeByOrigin = new Map<
                          string,
                          { rowSpan: number; colSpan: number }
                        >()
                        for (const merge of table.merges) {
                          mergeByOrigin.set(`${merge.row}:${merge.col}`, {
                            rowSpan: merge.rowSpan,
                            colSpan: merge.colSpan,
                          })
                          for (let r = merge.row; r < merge.row + merge.rowSpan; r += 1) {
                            for (let c = merge.col; c < merge.col + merge.colSpan; c += 1) {
                              if (r !== merge.row || c !== merge.col) coveredCells.add(`${r}:${c}`)
                            }
                          }
                        }
                        const tableModified =
                          !table.isNew &&
                          ((tableOpsDrafts[table.id]?.length ?? 0) > 0 ||
                            !sameMerges(table.merges, table.sourceMerges) ||
                            (tableLinkDrafts[table.id] !== undefined &&
                              tableLinkDrafts[table.id]!.trim() !== (table.hyperlink ?? '')) ||
                            table.cells.some((cell) => {
                              const styleDraft = cellStyleDrafts[cell.id]
                              return (
                                (drafts[cell.id] ?? cell.text) !== cell.text ||
                                (styleDraft ? !sameCellStyle(styleDraft, cell.style) : false)
                              )
                            }))
                        return (
                          <div
                            key={table.id}
                            data-testid={`pptx-edit-table-${activeNumber}-${table.sourceIndex}`}
                            className="rounded-lg bg-muted-soft p-3"
                          >
                            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                              <div className="flex min-w-0 items-center gap-1.5 text-label">
                                <Table2 className="h-4 w-4 shrink-0 text-muted-foreground" />
                                <span className="truncate font-medium text-foreground">
                                  {table.name}
                                </span>
                                <span className="shrink-0 text-size-badge text-muted-foreground">
                                  {t('tableRowsCols', {
                                    rows: table.rowCount,
                                    cols: table.colCount,
                                  })}
                                </span>
                                {tableModified ? (
                                  <span className="shrink-0 rounded-md bg-muted-soft px-1.5 py-0.5 text-size-badge text-foreground">
                                    {t('modifiedLabel')}
                                  </span>
                                ) : null}
                              </div>
                              <div className="flex shrink-0 items-center gap-1">
                                {tableModified ? (
                                  <Button
                                    variant="ghost"
                                    size="sm"
                                    onClick={() => resetTable(table)}
                                    aria-label={t('restoreTableAria', { name: table.name })}
                                  >
                                    <RotateCcw className="h-3.5 w-3.5" />
                                    {t('restoreTableText')}
                                  </Button>
                                ) : null}
                                <Tooltip content={t('duplicateBlock')}>
                                  <Button
                                    variant="ghost"
                                    size="icon-xs"
                                    onClick={() => duplicateTable(table)}
                                    aria-label={t('duplicateBlock')}
                                    data-testid={`pptx-edit-table-duplicate-${activeNumber}-${table.sourceIndex}`}
                                    className="text-muted-foreground hover:text-foreground"
                                  >
                                    <Copy className="h-3.5 w-3.5" />
                                  </Button>
                                </Tooltip>
                              </div>
                            </div>
                            <div className="mb-2 flex flex-wrap items-center gap-1.5 text-size-badge text-muted-foreground">
                              <label className="inline-flex min-w-0 flex-1 items-center gap-1">
                                <span className="shrink-0">{t('shapeLink')}</span>
                                <Input
                                  type="text"
                                  inputMode="url"
                                  value={tableLinkDrafts[table.id] ?? table.hyperlink ?? ''}
                                  onChange={(event) => setTableLink(table, event.target.value)}
                                  placeholder={t('shapeLinkPlaceholder')}
                                  aria-label={t('shapeLinkAria', { name: table.name })}
                                  data-testid={`pptx-edit-table-link-${activeNumber}-${table.sourceIndex}`}
                                  className="h-7 min-w-[180px] flex-1 rounded-md border border-line-container bg-background px-2 text-label text-foreground outline-none focus-visible:border-line-focus"
                                />
                              </label>
                            </div>
                            <div className="mb-2 flex flex-wrap items-center gap-1.5">
                              <Button
                                variant="outline"
                                size="xs"
                                className="text-size-badge"
                                onClick={() =>
                                  applyTableOp(table, { kind: 'insertRow', index: selectedRow })
                                }
                                data-testid={`pptx-edit-insert-row-above-${activeNumber}-${table.sourceIndex}`}
                              >
                                <Plus className="h-3 w-3" />
                                {t('tableInsertRowAbove')}
                              </Button>
                              <Button
                                variant="outline"
                                size="xs"
                                className="text-size-badge"
                                onClick={() =>
                                  applyTableOp(table, { kind: 'insertRow', index: selectedRow + 1 })
                                }
                                data-testid={`pptx-edit-insert-row-below-${activeNumber}-${table.sourceIndex}`}
                              >
                                <Plus className="h-3 w-3" />
                                {t('tableInsertRowBelow')}
                              </Button>
                              <Button
                                variant="outline"
                                size="xs"
                                className="text-size-badge"
                                onClick={() =>
                                  applyTableOp(table, { kind: 'deleteRow', index: selectedRow })
                                }
                                data-testid={`pptx-edit-delete-row-${activeNumber}-${table.sourceIndex}`}
                              >
                                <Trash2 className="h-3 w-3" />
                                {t('tableDeleteRow')}
                              </Button>
                              <Button
                                variant="outline"
                                size="xs"
                                className="text-size-badge"
                                onClick={() =>
                                  applyTableOp(table, { kind: 'insertCol', index: selectedCol })
                                }
                                data-testid={`pptx-edit-insert-col-left-${activeNumber}-${table.sourceIndex}`}
                              >
                                <Plus className="h-3 w-3" />
                                {t('tableInsertColLeft')}
                              </Button>
                              <Button
                                variant="outline"
                                size="xs"
                                className="text-size-badge"
                                onClick={() =>
                                  applyTableOp(table, { kind: 'insertCol', index: selectedCol + 1 })
                                }
                                data-testid={`pptx-edit-insert-col-right-${activeNumber}-${table.sourceIndex}`}
                              >
                                <Plus className="h-3 w-3" />
                                {t('tableInsertColRight')}
                              </Button>
                              <Button
                                variant="outline"
                                size="xs"
                                className="text-size-badge"
                                onClick={() =>
                                  applyTableOp(table, { kind: 'deleteCol', index: selectedCol })
                                }
                                data-testid={`pptx-edit-delete-col-${activeNumber}-${table.sourceIndex}`}
                              >
                                <Trash2 className="h-3 w-3" />
                                {t('tableDeleteCol')}
                              </Button>
                              <span
                                className="mx-0.5 h-4 w-px shrink-0 bg-line-container"
                                aria-hidden="true"
                              />
                              <Button
                                variant="outline"
                                size="xs"
                                className="text-size-badge"
                                onClick={() => mergeCellRight(table)}
                                data-testid={`pptx-edit-merge-right-${activeNumber}-${table.sourceIndex}`}
                              >
                                {t('mergeRight')}
                              </Button>
                              <Button
                                variant="outline"
                                size="xs"
                                className="text-size-badge"
                                onClick={() => mergeCellDown(table)}
                                data-testid={`pptx-edit-merge-down-${activeNumber}-${table.sourceIndex}`}
                              >
                                {t('mergeDown')}
                              </Button>
                              <Button
                                variant="outline"
                                size="xs"
                                className="text-size-badge"
                                onClick={() => splitTableCell(table)}
                                data-testid={`pptx-edit-split-cell-${activeNumber}-${table.sourceIndex}`}
                              >
                                {t('splitCell')}
                              </Button>
                            </div>
                            {selectedCell && selectedCellStyle ? (
                              <div className="mb-2 flex flex-wrap items-center gap-1">
                                <span className="mr-1 text-size-badge text-muted-foreground">
                                  {t('cellStyle')}
                                </span>
                                <Button
                                  variant="ghost"
                                  size="icon-xs"
                                  onClick={() =>
                                    setCellStyle(selectedCell, { bold: !selectedCellStyle.bold })
                                  }
                                  aria-label={t('boldAria', { name: selectedCell.name })}
                                  aria-pressed={selectedCellStyle.bold}
                                  data-tooltip={t('boldTitle')}
                                  data-testid={`pptx-edit-cell-bold-${activeNumber}-${table.sourceIndex}`}
                                  className={toggleButtonClass(selectedCellStyle.bold)}
                                >
                                  <Bold className="h-3.5 w-3.5" />
                                </Button>
                                <Button
                                  variant="ghost"
                                  size="icon-xs"
                                  onClick={() =>
                                    setCellStyle(selectedCell, {
                                      italic: !selectedCellStyle.italic,
                                    })
                                  }
                                  aria-label={t('italicAria', { name: selectedCell.name })}
                                  aria-pressed={selectedCellStyle.italic}
                                  data-tooltip={t('italicTitle')}
                                  data-testid={`pptx-edit-cell-italic-${activeNumber}-${table.sourceIndex}`}
                                  className={toggleButtonClass(selectedCellStyle.italic)}
                                >
                                  <Italic className="h-3.5 w-3.5" />
                                </Button>
                                <Button
                                  variant="ghost"
                                  size="icon-xs"
                                  onClick={() =>
                                    setCellStyle(selectedCell, {
                                      underline: !selectedCellStyle.underline,
                                    })
                                  }
                                  aria-label={t('underlineAria', { name: selectedCell.name })}
                                  aria-pressed={selectedCellStyle.underline}
                                  data-tooltip={t('underlineTitle')}
                                  data-testid={`pptx-edit-cell-underline-${activeNumber}-${table.sourceIndex}`}
                                  className={toggleButtonClass(selectedCellStyle.underline)}
                                >
                                  <Underline className="h-3.5 w-3.5" />
                                </Button>
                                <Button
                                  variant="ghost"
                                  size="icon-xs"
                                  onClick={() =>
                                    setCellStyle(selectedCell, {
                                      strike: !(selectedCellStyle.strike ?? false),
                                    })
                                  }
                                  aria-label={t('strikeAria', { name: selectedCell.name })}
                                  aria-pressed={selectedCellStyle.strike ?? false}
                                  data-testid={`pptx-edit-cell-strike-${activeNumber}-${table.sourceIndex}`}
                                  className={toggleButtonClass(selectedCellStyle.strike ?? false)}
                                >
                                  <Strikethrough className="h-3.5 w-3.5" />
                                </Button>
                                <span
                                  className="mx-0.5 h-4 w-px shrink-0 bg-line-container"
                                  aria-hidden="true"
                                />
                                {ALIGN_OPTIONS.map((item) => (
                                  <Button
                                    key={item.value}
                                    variant="ghost"
                                    size="icon-xs"
                                    onClick={() =>
                                      setCellStyle(selectedCell, { align: item.value })
                                    }
                                    aria-label={`${selectedCell.name} ${t(item.labelKey)}`}
                                    aria-pressed={selectedCellStyle.align === item.value}
                                    data-tooltip={t(item.labelKey)}
                                    data-testid={`pptx-edit-cell-align-${item.value}-${activeNumber}-${table.sourceIndex}`}
                                    className={toggleButtonClass(
                                      selectedCellStyle.align === item.value,
                                    )}
                                  >
                                    {alignIconOf(item.value)}
                                  </Button>
                                ))}
                                <span
                                  className="mx-0.5 h-4 w-px shrink-0 bg-line-container"
                                  aria-hidden="true"
                                />
                                <NativeSelect
                                  value={
                                    FONT_SIZE_OPTIONS.includes(selectedCellStyle.fontSizePt)
                                      ? selectedCellStyle.fontSizePt
                                      : 18
                                  }
                                  onChange={(event) =>
                                    setCellStyle(selectedCell, {
                                      fontSizePt: Number(event.target.value),
                                    })
                                  }
                                  aria-label={t('fontSizeAria', { name: selectedCell.name })}
                                  data-tooltip={t('fontSizeTitle')}
                                  data-testid={`pptx-edit-cell-fontsize-${activeNumber}-${table.sourceIndex}`}
                                  className="h-7 rounded-md border border-line-container bg-background px-1.5 text-label text-foreground outline-none focus-visible:border-line-focus"
                                >
                                  {FONT_SIZE_OPTIONS.map((size) => (
                                    <option key={size} value={size}>
                                      {t('fontSizeValue', { size })}
                                    </option>
                                  ))}
                                </NativeSelect>
                                <NativeSelect
                                  value={selectedCellStyle.fontFamily ?? ''}
                                  onChange={(event) =>
                                    setCellStyle(selectedCell, {
                                      fontFamily: event.target.value,
                                    })
                                  }
                                  aria-label={t('fontAria', { name: selectedCell.name })}
                                  data-tooltip={t('fontTitle')}
                                  data-testid={`pptx-edit-cell-fontfamily-${activeNumber}-${table.sourceIndex}`}
                                  className="h-7 max-w-[7.5rem] rounded-md border border-line-container bg-background px-1.5 text-label text-foreground outline-none focus-visible:border-line-focus"
                                >
                                  {(selectedCellStyle.fontFamily ?? '') &&
                                  !FONT_FAMILY_OPTIONS.some(
                                    (item) => item.value === (selectedCellStyle.fontFamily ?? ''),
                                  ) ? (
                                    <option value={selectedCellStyle.fontFamily}>
                                      {selectedCellStyle.fontFamily}
                                    </option>
                                  ) : null}
                                  {FONT_FAMILY_OPTIONS.map((option) => (
                                    <option key={option.value} value={option.value}>
                                      {t(option.labelKey)}
                                    </option>
                                  ))}
                                </NativeSelect>
                                <NativeSelect
                                  value={selectedCellStyle.letterSpacingPt ?? 0}
                                  onChange={(event) =>
                                    setCellStyle(selectedCell, {
                                      letterSpacingPt: Number(event.target.value),
                                    })
                                  }
                                  aria-label={t('letterSpacingFieldAria', {
                                    name: selectedCell.name,
                                  })}
                                  data-tooltip={t('letterSpacingTitle')}
                                  data-testid={`pptx-edit-cell-letterspacing-${activeNumber}-${table.sourceIndex}`}
                                  className="h-7 rounded-md border border-line-container bg-background px-1.5 text-label text-foreground outline-none focus-visible:border-line-focus"
                                >
                                  {!LETTER_SPACING_OPTIONS.some(
                                    (item) =>
                                      item.value === (selectedCellStyle.letterSpacingPt ?? 0),
                                  ) ? (
                                    <option value={selectedCellStyle.letterSpacingPt ?? 0}>
                                      {(selectedCellStyle.letterSpacingPt ?? 0) > 0
                                        ? t('spacingWide', {
                                            value: selectedCellStyle.letterSpacingPt ?? 0,
                                          })
                                        : t('spacingTight', {
                                            value: Math.abs(selectedCellStyle.letterSpacingPt ?? 0),
                                          })}
                                    </option>
                                  ) : null}
                                  {LETTER_SPACING_OPTIONS.map((option) => (
                                    <option key={option.value} value={option.value}>
                                      {t(option.labelKey)}
                                    </option>
                                  ))}
                                </NativeSelect>
                                <NativeSelect
                                  value={selectedCellStyle.fill ?? ''}
                                  onChange={(event) =>
                                    setCellStyle(selectedCell, {
                                      fill: event.target.value || null,
                                    })
                                  }
                                  aria-label={t('cellFillAria', { name: selectedCell.name })}
                                  data-testid={`pptx-edit-cell-fill-${activeNumber}-${table.sourceIndex}`}
                                  className="h-7 rounded-md border border-line-container bg-background px-1.5 text-label text-foreground outline-none focus-visible:border-line-focus"
                                >
                                  {colorOptionsWith(
                                    SHAPE_FILL_OPTIONS,
                                    selectedCellStyle.fill ?? '',
                                  ).map((option) => (
                                    <option key={option.value} value={option.value}>
                                      {t(option.labelKey)}
                                    </option>
                                  ))}
                                </NativeSelect>
                                <NativeSelect
                                  value={selectedCellStyle.highlight ?? ''}
                                  onChange={(event) =>
                                    setCellStyle(selectedCell, {
                                      highlight: event.target.value || undefined,
                                    })
                                  }
                                  aria-label={t('cellHighlightAria', { name: selectedCell.name })}
                                  data-testid={`pptx-edit-cell-highlight-${activeNumber}-${table.sourceIndex}`}
                                  className="h-7 rounded-md border border-line-container bg-background px-1.5 text-label text-foreground outline-none focus-visible:border-line-focus"
                                >
                                  {colorOptionsWith(
                                    HIGHLIGHT_OPTIONS,
                                    selectedCellStyle.highlight ?? '',
                                  ).map((option) => (
                                    <option key={option.value} value={option.value}>
                                      {t(option.labelKey)}
                                    </option>
                                  ))}
                                </NativeSelect>
                                <label className="inline-flex h-7 cursor-pointer items-center gap-1 rounded-md border border-line-container bg-background px-1.5 text-size-badge text-muted-foreground hover:bg-muted">
                                  <Input
                                    type="color"
                                    value={safeHexColor(selectedCellStyle.color)}
                                    onChange={(event) =>
                                      setCellStyle(selectedCell, {
                                        color: event.target.value.toUpperCase(),
                                      })
                                    }
                                    aria-label={t('textColorAria', { name: selectedCell.name })}
                                    data-tooltip={t('textColorTitle')}
                                    data-testid={`pptx-edit-cell-color-${activeNumber}-${table.sourceIndex}`}
                                    className="inline-block h-4 w-4 cursor-pointer rounded-none border-0 bg-transparent p-0 shadow-none"
                                  />
                                  {t('textColorShort')}
                                </label>
                                <span
                                  className="mx-0.5 h-4 w-px shrink-0 bg-line-container"
                                  aria-hidden="true"
                                />
                                <label className="inline-flex items-center gap-1">
                                  <span>{t('shapeBorder')}</span>
                                  <NativeSelect
                                    value={
                                      selectedCellStyle.borderWidthPt === null
                                        ? ''
                                        : String(selectedCellStyle.borderWidthPt)
                                    }
                                    onChange={(event) => {
                                      const raw = event.target.value
                                      if (raw === '') {
                                        setCellStyle(selectedCell, {
                                          borderWidthPt: null,
                                          borderColor: null, // stroke-exempt: 文档表格单元格内容边框默认值
                                        })
                                        return
                                      }
                                      const width = Number(raw)
                                      setCellStyle(selectedCell, {
                                        borderWidthPt: width,
                                        borderColor:
                                          width > 0
                                            ? (selectedCellStyle.borderColor ??
                                              PPTX_CELL_BORDER_LINE_COLOR)
                                            : selectedCellStyle.borderColor,
                                      })
                                    }}
                                    aria-label={t('cellBorderAria', { name: selectedCell.name })}
                                    data-testid={`pptx-edit-cell-borderwidth-${activeNumber}-${table.sourceIndex}`}
                                    className="h-7 rounded-md border border-line-container bg-background px-1.5 text-label text-foreground outline-none focus-visible:border-line-focus"
                                  >
                                    {CELL_BORDER_WIDTH_OPTIONS.map((option) => (
                                      <option key={option.value} value={option.value}>
                                        {t(option.labelKey, { value: option.value })}
                                      </option>
                                    ))}
                                  </NativeSelect>
                                </label>
                                <label className="inline-flex h-7 cursor-pointer items-center gap-1 rounded-md border border-line-container bg-background px-1.5 text-size-badge text-muted-foreground hover:bg-muted">
                                  <Input
                                    type="color"
                                    value={safeHexColor(
                                      selectedCellStyle.borderColor ?? PPTX_CELL_BORDER_LINE_COLOR,
                                    )}
                                    onChange={(event) =>
                                      setCellStyle(selectedCell, {
                                        borderColor: event.target.value.toUpperCase(), // stroke-exempt: 文档表格单元格内容边框颜色
                                        borderWidthPt:
                                          selectedCellStyle.borderWidthPt &&
                                          selectedCellStyle.borderWidthPt > 0
                                            ? selectedCellStyle.borderWidthPt
                                            : 1,
                                      })
                                    }
                                    aria-label={t('shapeBorderColorAria', {
                                      name: selectedCell.name,
                                    })}
                                    data-testid={`pptx-edit-cell-bordercolor-${activeNumber}-${table.sourceIndex}`}
                                    className="inline-block h-4 w-4 cursor-pointer rounded-none border-0 bg-transparent p-0 shadow-none focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-line-focus"
                                  />
                                  {t('borderColorLabel')}
                                </label>
                                <span
                                  className="mx-0.5 h-4 w-px shrink-0 bg-line-container"
                                  aria-hidden="true"
                                />
                                <label className="inline-flex h-7 cursor-text items-center gap-1 rounded-md border border-line-container bg-background px-1.5 hover:bg-muted">
                                  <span>{t('colWidth')}</span>
                                  <Input
                                    type="number"
                                    min={0.3}
                                    max={50}
                                    step={0.5}
                                    value={
                                      Math.round(
                                        ((table.columnWidths[selectedCol] ?? 0) / 360000) * 100,
                                      ) / 100
                                    }
                                    onChange={(event) => {
                                      const next = Number(event.target.value)
                                      if (Number.isFinite(next)) {
                                        setTableDimension(table, 'columnWidth', selectedCol, next)
                                      }
                                    }}
                                    aria-label={t('tableColumnWidthAria', {
                                      name: table.name,
                                      col: selectedCol + 1,
                                    })}
                                    data-testid={`pptx-edit-table-colwidth-${activeNumber}-${table.sourceIndex}`}
                                    className="h-5 w-12 bg-transparent text-right tabular-nums text-label text-foreground outline-none"
                                  />
                                  <span>{t('cm')}</span>
                                </label>
                                <label className="inline-flex h-7 cursor-text items-center gap-1 rounded-md border border-line-container bg-background px-1.5 hover:bg-muted">
                                  <span>{t('rowHeight')}</span>
                                  <Input
                                    type="number"
                                    min={0.3}
                                    max={50}
                                    step={0.5}
                                    value={
                                      Math.round(
                                        ((table.rowHeights[selectedRow] ?? 0) / 360000) * 100,
                                      ) / 100
                                    }
                                    onChange={(event) => {
                                      const next = Number(event.target.value)
                                      if (Number.isFinite(next)) {
                                        setTableDimension(table, 'rowHeight', selectedRow, next)
                                      }
                                    }}
                                    aria-label={t('tableRowHeightAria', {
                                      name: table.name,
                                      row: selectedRow + 1,
                                    })}
                                    data-testid={`pptx-edit-table-rowheight-${activeNumber}-${table.sourceIndex}`}
                                    className="h-5 w-12 bg-transparent text-right tabular-nums text-label text-foreground outline-none"
                                  />
                                  <span>{t('cm')}</span>
                                </label>
                              </div>
                            ) : null}
                            <div className="overflow-x-auto">
                              <table className="w-full table-fixed border-collapse">
                                <thead>
                                  <tr>
                                    <th className="w-8 border border-line-container bg-muted-soft px-2 py-1 text-size-badge font-normal text-muted-foreground" />
                                    {Array.from({ length: table.colCount }, (_, col) => (
                                      <th
                                        key={col}
                                        className="border border-line-container bg-muted-soft px-2 py-1 text-size-badge font-normal text-muted-foreground"
                                      >
                                        {col + 1}
                                      </th>
                                    ))}
                                  </tr>
                                </thead>
                                <tbody>
                                  {Array.from({ length: table.rowCount }, (_, row) => (
                                    <tr key={row}>
                                      <td className="border border-line-container bg-muted-soft px-2 py-1 text-center text-size-badge text-muted-foreground">
                                        {row + 1}
                                      </td>
                                      {table.cells
                                        .filter((cell) => cell.row === row)
                                        .sort((a, b) => a.col - b.col)
                                        .map((cell: PptxEditableTableCell) => {
                                          if (coveredCells.has(`${cell.row}:${cell.col}`))
                                            return null
                                          const merge = mergeByOrigin.get(`${cell.row}:${cell.col}`)
                                          const current = drafts[cell.id] ?? cell.text
                                          const modified = current !== cell.text
                                          const selected =
                                            cell.row === selectedRow && cell.col === selectedCol
                                          return (
                                            <td
                                              key={cell.id}
                                              rowSpan={
                                                merge && merge.rowSpan > 1
                                                  ? merge.rowSpan
                                                  : undefined
                                              }
                                              colSpan={
                                                merge && merge.colSpan > 1
                                                  ? merge.colSpan
                                                  : undefined
                                              }
                                              className={
                                                modified
                                                  ? 'border border-line-selected bg-muted-soft p-1 align-top'
                                                  : selected
                                                    ? 'border border-line-container bg-muted-soft p-1 align-top ring-1 ring-inset ring-line-selected'
                                                    : 'border border-line-container p-1 align-top'
                                              }
                                            >
                                              <Textarea
                                                value={current}
                                                onChange={(event) =>
                                                  setDraft(cell.id, event.target.value)
                                                }
                                                onClick={() =>
                                                  setTableSelections((prev) => ({
                                                    ...prev,
                                                    [table.id]: {
                                                      row: cell.row,
                                                      col: cell.col,
                                                    },
                                                  }))
                                                }
                                                onFocus={() =>
                                                  setTableSelections((prev) => ({
                                                    ...prev,
                                                    [table.id]: {
                                                      row: cell.row,
                                                      col: cell.col,
                                                    },
                                                  }))
                                                }
                                                rows={Math.min(
                                                  4,
                                                  Math.max(1, current.split('\n').length),
                                                )}
                                                aria-label={t('cellAria', {
                                                  number: activeNumber,
                                                  name: table.name,
                                                  cell: cell.name,
                                                })}
                                                placeholder={t('cellPlaceholder')}
                                                data-testid={`pptx-edit-cell-${activeNumber}-${cell.sourceIndex}-${cell.row}-${cell.col}`}
                                                className="min-h-8 resize-y px-2 py-1 text-label leading-5"
                                              />
                                            </td>
                                          )
                                        })}
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                            </div>
                          </div>
                        )
                      })}

                      {active.copyOfIndex === undefined
                        ? active.charts.map((chart, chartIndex) => {
                            const draft = chartDrafts[chart.chartPath] ?? chart.data
                            const modified = !sameChartData(draft, chart.data)
                            const updateChart = (
                              updater: (current: PptxChartData) => PptxChartData,
                            ) =>
                              setChartDrafts((prev) => ({
                                ...prev,
                                [chart.chartPath]: updater(
                                  prev[chart.chartPath] ?? cloneChartData(chart.data),
                                ),
                              }))
                            return (
                              <div
                                key={chart.id}
                                data-testid={`pptx-edit-chart-${activeNumber}-${chartIndex}`}
                                className="rounded-lg bg-muted-soft p-3"
                              >
                                <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                                  <div className="flex min-w-0 items-center gap-1.5 text-label">
                                    <BarChart3 className="h-4 w-4 shrink-0 text-muted-foreground" />
                                    <span className="truncate font-medium text-foreground">
                                      {chart.name}
                                    </span>
                                    <span className="shrink-0 text-size-badge text-muted-foreground">
                                      {t('chartCount', {
                                        categories: draft.categories.length,
                                        series: draft.series.length,
                                      })}
                                    </span>
                                    {modified ? (
                                      <span className="shrink-0 rounded-md bg-muted-soft px-1.5 py-0.5 text-size-badge text-foreground">
                                        {t('modifiedLabel')}
                                      </span>
                                    ) : null}
                                  </div>
                                  {modified ? (
                                    <Button
                                      variant="ghost"
                                      size="xs"
                                      onClick={() =>
                                        setChartDrafts((prev) => {
                                          const next = { ...prev }
                                          delete next[chart.chartPath]
                                          return next
                                        })
                                      }
                                      data-testid={`pptx-edit-chart-reset-${activeNumber}-${chartIndex}`}
                                    >
                                      <RotateCcw className="h-3.5 w-3.5" />
                                      {t('restoreOriginal')}
                                    </Button>
                                  ) : null}
                                </div>
                                <p className="mb-2 text-size-badge text-muted-foreground">
                                  {t('chartHint')}
                                </p>
                                <label className="mb-2 flex items-center gap-2 text-size-badge text-muted-foreground">
                                  <span className="shrink-0">{t('chartTitle')}</span>
                                  <Input
                                    type="text"
                                    value={draft.title}
                                    onChange={(event) =>
                                      updateChart((current) => ({
                                        ...current,
                                        title: event.target.value,
                                      }))
                                    }
                                    data-testid={`pptx-edit-chart-title-${activeNumber}-${chartIndex}`}
                                    className="h-7 min-w-[180px] flex-1 rounded-md border border-line-container bg-background px-2 text-label text-foreground outline-none focus-visible:border-line-focus"
                                  />
                                </label>
                                <div className="overflow-x-auto">
                                  <table className="w-full border-collapse text-size-badge">
                                    <thead>
                                      <tr>
                                        <th className="border border-line-container bg-muted-soft px-2 py-1 text-left font-normal text-muted-foreground">
                                          {t('chartSeries')}
                                        </th>
                                        {draft.categories.map((_, categoryIndex) => (
                                          <th
                                            key={categoryIndex}
                                            className="min-w-[88px] border border-line-container bg-muted-soft p-1 font-normal"
                                          >
                                            <Input
                                              type="text"
                                              value={draft.categories[categoryIndex] ?? ''}
                                              onChange={(event) =>
                                                updateChart((current) => ({
                                                  ...current,
                                                  categories: current.categories.map(
                                                    (item, index) =>
                                                      index === categoryIndex
                                                        ? event.target.value
                                                        : item,
                                                  ),
                                                }))
                                              }
                                              aria-label={t('chartCategoryAria', {
                                                index: categoryIndex + 1,
                                              })}
                                              data-testid={`pptx-edit-chart-cat-${activeNumber}-${chartIndex}-${categoryIndex}`}
                                              className="h-6 w-full rounded-md border border-line-container bg-background px-1 text-label text-foreground outline-none focus-visible:border-line-focus"
                                            />
                                          </th>
                                        ))}
                                      </tr>
                                    </thead>
                                    <tbody>
                                      {draft.series.map((series, seriesIndex) => (
                                        <tr key={seriesIndex}>
                                          <td className="border border-line-container p-1">
                                            <Input
                                              type="text"
                                              value={series.name}
                                              onChange={(event) =>
                                                updateChart((current) => ({
                                                  ...current,
                                                  series: current.series.map((item, index) =>
                                                    index === seriesIndex
                                                      ? { ...item, name: event.target.value }
                                                      : item,
                                                  ),
                                                }))
                                              }
                                              aria-label={t('chartSeriesNameAria', {
                                                index: seriesIndex + 1,
                                              })}
                                              data-testid={`pptx-edit-chart-series-name-${activeNumber}-${chartIndex}-${seriesIndex}`}
                                              className="h-6 w-full rounded-md border border-line-container bg-background px-1 text-label text-foreground outline-none focus-visible:border-line-focus"
                                            />
                                          </td>
                                          {draft.categories.map((_, categoryIndex) => (
                                            <td
                                              key={categoryIndex}
                                              className="border border-line-container p-1"
                                            >
                                              <Input
                                                type="text"
                                                inputMode="decimal"
                                                value={String(series.values[categoryIndex] ?? 0)}
                                                onChange={(event) =>
                                                  updateChart((current) => {
                                                    const raw = event.target.value.trim()
                                                    const parsed = Number(raw)
                                                    const value = Number.isFinite(parsed)
                                                      ? parsed
                                                      : 0
                                                    return {
                                                      ...current,
                                                      series: current.series.map((item, index) =>
                                                        index === seriesIndex
                                                          ? {
                                                              ...item,
                                                              values: item.values.map((v, i) =>
                                                                i === categoryIndex ? value : v,
                                                              ),
                                                            }
                                                          : item,
                                                      ),
                                                    }
                                                  })
                                                }
                                                aria-label={t('chartValueAria', {
                                                  series: seriesIndex + 1,
                                                  category: categoryIndex + 1,
                                                })}
                                                data-testid={`pptx-edit-chart-value-${activeNumber}-${chartIndex}-${seriesIndex}-${categoryIndex}`}
                                                className="h-6 w-full min-w-[72px] rounded-md border border-line-container bg-background px-1 text-right tabular-nums text-label text-foreground outline-none focus-visible:border-line-focus"
                                              />
                                            </td>
                                          ))}
                                        </tr>
                                      ))}
                                    </tbody>
                                  </table>
                                </div>
                              </div>
                            )
                          })
                        : null}
                    </>
                  )}
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
