// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import type JSZip from 'jszip'
import { parseOfficeXml, serializeOfficeXml } from './office-xml'
import {
  DEFAULT_PPTX_TABLE_CELL_STYLE,
  PPTX_TIMELINE_PRESET,
  parsePptxVisual,
  type PptxBulletStyle,
  type PptxImageCrop,
  type PptxLayoutInfo,
  type PptxLineEnd,
  type PptxRichRun,
  type PptxShapeGradient,
  type PptxShapeLineDash,
  type PptxShapePreset,
  type PptxSlideTransition,
  type PptxSlideTransitionEffect,
  type PptxSlideTransitionSpeed,
  type PptxTableMerge,
  type PptxTableCellStyle,
  type PptxTextAutoFit,
  type PptxTextShape,
  type PptxTimelineAnimation,
  type PptxTimelineEffect,
  type PptxTimelineTrigger,
  type PptxVisualDeck,
  type PptxVisualSlide,
} from './pptx-visual-parser'
import {
  buildPptxChartXml,
  patchPptxChartData,
  patchPptxChartTypeXml,
  type PptxChartData,
  type PptxChartEdit,
  type PptxChartType,
} from './pptx-chart'
export type { PptxChartData, PptxChartEdit } from './pptx-chart'
import {
  OFFICE_IMAGE_REL_TYPE,
  parseOfficeImageDataUrl,
  type ParsedOfficeImage,
} from './office-image'

export type {
  PptxBulletStyle,
  PptxImageCrop,
  PptxLayoutInfo,
  PptxLayoutPlaceholder,
  PptxLineEnd,
  PptxRichRun,
  PptxRichRunExplicitStyle,
  PptxShapeGradient,
  PptxShapeLineDash,
  PptxShapePreset,
  PptxSlideTransition,
  PptxSlideTransitionEffect,
  PptxSlideTransitionSpeed,
  PptxTableMerge,
  PptxTableCellStyle,
  PptxTextAutoFit,
  PptxTimelineAnimation,
  PptxTimelineEffect,
  PptxTimelineTrigger,
} from './pptx-visual-parser'

const A_NS = 'http://schemas.openxmlformats.org/drawingml/2006/main'
const P_NS = 'http://schemas.openxmlformats.org/presentationml/2006/main'
const R_NS = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships'
const REL_NS = 'http://schemas.openxmlformats.org/package/2006/relationships'
const SLIDE_REL_TYPE = `${R_NS}/slide`
const HYPERLINK_REL_TYPE = `${R_NS}/hyperlink`
const SLIDE_CONTENT_TYPE = 'application/vnd.openxmlformats-officedocument.presentationml.slide+xml'
const NOTES_SLIDE_REL_TYPE = `${R_NS}/notesSlide`
const NOTES_MASTER_REL_TYPE = `${R_NS}/notesMaster`
const THEME_REL_TYPE = `${R_NS}/theme`
const NOTES_SLIDE_CONTENT_TYPE =
  'application/vnd.openxmlformats-officedocument.presentationml.notesSlide+xml'
const NOTES_MASTER_CONTENT_TYPE =
  'application/vnd.openxmlformats-officedocument.presentationml.notesMaster+xml'

export type PptxEditorReason = 'not-pptx' | 'zip-failed' | 'no-slides'
export type PptxPatchReason =
  | 'not-pptx'
  | 'zip-failed'
  | 'no-slides'
  | 'slide-missing'
  | 'table-missing'
  | 'table-last-cell'
  | 'cell-missing'
  | 'image-invalid'
  | 'image-missing'
  | 'hyperlink-invalid'
  | 'xml-failed'
  | 'deck-failed'
  | 'chart-missing'
  | 'chart-invalid'
  | 'shape-missing'
  | 'shape-not-movable'
  | 'invalid-group'
  | 'layout-missing'
  | 'invalid-layout'
  | 'invalid-style'
  | 'run-missing'
  | 'invalid-animation'
  | 'invalid-data'
  | 'invalid-geometry'

export type PptxTextAlign = 'left' | 'center' | 'right' | 'justify'
export type PptxVerticalAlign = 'top' | 'center' | 'bottom'

export interface PptxTextStyle {
  readonly fontSizePt?: number
  readonly bold?: boolean
  readonly italic?: boolean
  readonly underline?: boolean
  /** 是否带删除线。 */
  readonly strike?: boolean
  /** 字体名称；传空字符串表示恢复默认字体。 */
  readonly fontFamily?: string
  /** 字符间距（磅）；0 表示标准。 */
  readonly letterSpacingPt?: number
  readonly color?: string
  /** 文本高亮底色；传 null 或空字符串表示清除高亮。 */
  readonly highlight?: string | null
  readonly align?: PptxTextAlign
  /** 文本框内文字的垂直对齐方式。 */
  readonly verticalAlign?: PptxVerticalAlign
  /** 行距百分比（100 = 单倍行距）。 */
  readonly lineSpacing?: number
  readonly bullet?: PptxBulletStyle
}

export interface PptxTextStyleState {
  readonly fontSizePt: number
  readonly bold: boolean
  readonly italic: boolean
  readonly underline: boolean
  readonly strike: boolean
  readonly fontFamily: string
  readonly letterSpacingPt: number
  readonly color: string
  readonly highlight: string | null
  readonly align: PptxTextAlign
  readonly verticalAlign: PptxVerticalAlign
  readonly lineSpacing: number
  readonly bullet: PptxBulletStyle
}

export interface PptxTextBoxGeometry {
  /** 相对幻灯片宽高的比例(0–1),例如 0.07 表示距左缘 7%。 */
  x: number
  y: number
  w: number
  h: number
}

export interface PptxEditableTextBlock {
  readonly id: string
  readonly slideIndex: number
  readonly sourceIndex: number
  readonly name: string
  readonly text: string
  readonly paragraphCount: number
  readonly style: PptxTextStyleState
  /** 文本面板富文本 run 明细（含显式格式属性）。 */
  readonly richRuns?: readonly PptxRichRun[]
  readonly box: PptxTextBoxGeometry
  readonly fill?: string | null
  readonly line?: string | null
  readonly hyperlink?: string
  readonly autoFit?: PptxTextAutoFit
}

export interface PptxEditableTableCell {
  readonly id: string
  readonly tableId: string
  readonly slideIndex: number
  readonly sourceIndex: number
  readonly row: number
  readonly col: number
  readonly rowCount: number
  readonly colCount: number
  readonly name: string
  readonly text: string
  readonly style: PptxTableCellStyle
}

export interface PptxEditableTable {
  readonly id: string
  readonly slideIndex: number
  readonly sourceIndex: number
  readonly name: string
  readonly rowCount: number
  readonly colCount: number
  /** 各列宽度（EMU），与表格列一一对应。 */
  readonly columnWidths: readonly number[]
  /** 各行高度（EMU），与表格行一一对应。 */
  readonly rowHeights: readonly number[]
  /** 合并单元格区域；无合并时为空数组。 */
  readonly merges: readonly PptxTableMerge[]
  readonly cells: readonly PptxEditableTableCell[]
  /** 表格外部超链接地址（http/https/mailto）。 */
  readonly hyperlink?: string
}

export interface PptxEditableImage {
  readonly id: string
  readonly slideIndex: number
  readonly sourceIndex: number
  readonly name: string
  readonly src: string
  /** 图片媒体文件在 pptx 包内的路径（如 ppt/media/image1.png）。 */
  readonly mediaPath?: string
  readonly box: PptxTextBoxGeometry
  readonly rotation: number
  readonly crop: PptxImageCrop
  /** 图片外部超链接地址（http/https/mailto）。 */
  readonly hyperlink?: string
}

export interface PptxEditableShape {
  readonly id: string
  readonly slideIndex: number
  readonly sourceIndex: number
  readonly name: string
  readonly preset: PptxShapePreset
  readonly fill: string | null
  readonly fillGradient?: PptxShapeGradient | null
  readonly line: string | null
  readonly lineWidth: number
  readonly lineDash?: PptxShapeLineDash
  readonly lineHead?: PptxLineEnd
  readonly lineTail?: PptxLineEnd
  readonly rotation: number
  readonly opacity?: number
  readonly shadow?: boolean
  readonly flipH?: boolean
  readonly flipV?: boolean
  /** 形状外部超链接地址（http/https/mailto）。 */
  readonly hyperlink?: string
  readonly box: PptxTextBoxGeometry
}

export interface PptxSlideShapeEdit {
  readonly sourceIndex: number
  readonly preset?: PptxShapePreset
  readonly fill?: string | null
  readonly fillGradient?: PptxShapeGradient | null
  readonly line?: string | null
  readonly lineWidth?: number
  readonly lineDash?: PptxShapeLineDash | null
  readonly lineHead?: PptxLineEnd | null
  readonly lineTail?: PptxLineEnd | null
  readonly rotation?: number
  readonly opacity?: number | null
  readonly shadow?: boolean | null
  readonly flipH?: boolean | null
  readonly flipV?: boolean | null
  /** 形状外部超链接；null 表示移除链接。 */
  readonly hyperlink?: string | null
  readonly box?: PptxTextBoxGeometry
}

export interface PptxNewShape {
  readonly preset: PptxShapePreset
  readonly name?: string
  readonly box?: PptxTextBoxGeometry
  readonly fill?: string | null
  readonly fillGradient?: PptxShapeGradient | null
  readonly line?: string | null
  readonly lineWidth?: number
  readonly lineDash?: PptxShapeLineDash
  readonly lineHead?: PptxLineEnd
  readonly lineTail?: PptxLineEnd
  readonly rotation?: number
  readonly opacity?: number | null
  readonly shadow?: boolean | null
  readonly flipH?: boolean
  readonly flipV?: boolean
  /** 新形状外部超链接地址（http/https/mailto）。 */
  readonly hyperlink?: string
}

export interface PptxEditableChart {
  readonly id: string
  readonly slideIndex: number
  readonly name: string
  /** 图表部件在 pptx 包内的 XML 路径。 */
  readonly chartPath: string
  readonly data: PptxChartData
}

export type PptxShapeLayerMove = 'front' | 'back'

export interface PptxEditableShapeGroup {
  readonly groupIndex: number
  readonly name: string
  readonly childCount: number
}

export type PptxSlideLayerMove =
  | { readonly sourceIndex: number; readonly to: PptxShapeLayerMove }
  | { readonly sourceIndex: number; readonly delta: number }

export type PptxShapeGroupOp =
  | { readonly kind: 'group'; readonly sourceIndexes: readonly number[] }
  | { readonly kind: 'ungroup'; readonly groupIndex: number }

export interface PptxSlideTextStyleEdit {
  readonly sourceIndex: number
  readonly fontSizePt?: number | null
  readonly bold?: boolean | null
  readonly color?: string | null
}

/** 文本框自动适配设置变更（按形状源序号定位）。 */
export interface PptxTextAutoFitChange {
  readonly sourceIndex: number
  readonly autoFit: PptxTextAutoFit
}

export interface PptxSlideTextAutoFitEdit extends PptxTextAutoFitChange {
  readonly slideIndex: number
}

export interface PptxSlideRichTextEdit {
  readonly sourceIndex: number
  readonly paragraphIndex: number
  readonly runIndex: number
  readonly bold?: boolean | null
  readonly italic?: boolean | null
  readonly underline?: boolean | null
  readonly fontSizePt?: number | null
  readonly color?: string | null
  readonly fontFace?: string | null
}

export type PptxTimelineEditEasing = 'none' | 'easeIn' | 'easeOut' | 'easeInOut'

export interface PptxTimelineEditItem {
  readonly sourceIndex: number
  readonly effect: PptxTimelineEffect
  readonly trigger: PptxTimelineTrigger
  readonly durationMs: number
  readonly delayMs?: number
  readonly repeatCount?: number
  readonly pathDx?: number
  readonly pathDy?: number
  readonly easing?: PptxTimelineEditEasing
}

/** 普通逐页编辑通道：按页替换对象动画时间轴（空数组表示清除本页动画）。 */
export interface PptxSlideAnimationsEdit {
  readonly slideIndex: number
  readonly animations: readonly PptxTimelineEditItem[]
}

export type PptxChartObjectOp =
  | {
      readonly kind: 'add'
      readonly slideIndex: number
      readonly data: PptxChartData
      readonly x?: number
      readonly y?: number
      readonly width?: number
      readonly height?: number
    }
  | { readonly kind: 'remove'; readonly slideIndex: number; readonly chartIndex: number }
  | {
      readonly kind: 'type'
      readonly slideIndex: number
      readonly chartIndex: number
      readonly chartType: PptxChartType
    }

export interface PptxEditableSlide {
  readonly index: number
  readonly title: string
  readonly blocks: readonly PptxEditableTextBlock[]
  readonly tables: readonly PptxEditableTable[]
  readonly images: readonly PptxEditableImage[]
  readonly charts: readonly PptxEditableChart[]
  readonly shapes: readonly PptxEditableShape[]
  readonly notes: string | null
  /** 备注页在 pptx 包内的 XML 路径；无备注页时为 null。 */
  readonly notesPath?: string | null
  /** 按段落保留换行的备注正文。 */
  readonly notesText?: string
  /** 幻灯片自身设置的背景色；null 表示沿用版式或母版背景。 */
  readonly background: string | null
  /** 解析后的有效背景色（已叠加版式与母版回退），用于编辑面板展示。 */
  readonly effectiveBackground: string
  /** 幻灯片切换效果；null 表示无切换效果。 */
  readonly transition: PptxSlideTransition | null
  /** 是否在放映时隐藏。 */
  readonly hidden: boolean
  readonly otherShapeCount: number
  /** 当前使用的版式路径（ppt/slideLayouts/slideLayoutN.xml）。 */
  readonly layoutPath?: string
  /** 对象动画时间轴。 */
  readonly animations?: readonly PptxTimelineAnimation[]
  /** 第一层形状组合信息。 */
  readonly groups?: readonly PptxEditableShapeGroup[]
}

export interface PptxEditorSeed {
  readonly slides: readonly PptxEditableSlide[]
  readonly cx?: number
  readonly cy?: number
  /** 演示文稿缺少可用的 sldSz 尺寸声明。 */
  readonly slideSizeMissing?: boolean
  /** sldSz 上的预设页面类型（如 screen4x3）。 */
  readonly slideSizeType?: string
  /** 压缩包内缺少 ppt/presentation.xml。 */
  readonly presentationMissing?: boolean
  /** 全部版式与母版主题信息。 */
  readonly layouts?: readonly PptxLayoutInfo[]
  readonly reason?: PptxEditorReason
}

export interface PptxTextEdit {
  readonly slideIndex: number
  readonly sourceIndex: number
  readonly text: string
  /** 仅写回用户改动过的样式字段；不传时保留原有字体与对齐。 */
  readonly style?: PptxTextStyle
  /** 文本框外部超链接；传 null 表示清除。 */
  readonly hyperlink?: string | null
}

export interface PptxTableCellEdit {
  readonly slideIndex: number
  readonly sourceIndex: number
  readonly row: number
  readonly col: number
  readonly text: string
}

export type PptxTableStructureOpKind = 'insertRow' | 'deleteRow' | 'insertCol' | 'deleteCol'

export interface PptxTableStructureOp {
  readonly kind: PptxTableStructureOpKind
  /** 插入时的起始下标；删除时为目标行列下标。 */
  readonly index: number
}

export interface PptxSlideTableStructureEdit {
  /** 按页写回载荷中使用；整份演示文稿计划中由外层幻灯片决定页码。 */
  readonly slideIndex?: number
  readonly sourceIndex: number
  readonly ops: readonly PptxTableStructureOp[]
}

export interface PptxTableStructureEdit extends PptxSlideTableStructureEdit {
  readonly slideIndex: number
}

export interface PptxSlideTextEdit {
  readonly sourceIndex: number
  readonly text: string
  readonly style?: PptxTextStyle
  readonly hyperlink?: string | null
}

export interface PptxSlideCellEdit {
  readonly sourceIndex: number
  readonly row: number
  readonly col: number
  readonly text: string
}

export interface PptxSlideTableCellStyleEdit {
  readonly sourceIndex: number
  readonly row: number
  readonly col: number
  readonly style: PptxTableCellStyle
}

export interface PptxTableCellStyleEdit extends PptxSlideTableCellStyleEdit {
  readonly slideIndex: number
}

export interface PptxSlideTableGeometryEdit {
  /** 按页写回载荷中使用；整份演示文稿计划中由外层幻灯片决定页码。 */
  readonly slideIndex?: number
  readonly sourceIndex: number
  /** 调整后的列宽（EMU）；未传表示保持原列宽。 */
  readonly columnWidths?: readonly number[]
  /** 调整后的行高（EMU）；未传表示保持原行高。 */
  readonly rowHeights?: readonly number[]
  /** 表格外部超链接；null 表示移除链接。 */
  readonly hyperlink?: string | null
}

export interface PptxSlideTableMergesEdit {
  /** 按页写回载荷中使用；整份演示文稿计划中由外层幻灯片决定页码。 */
  readonly slideIndex?: number
  readonly sourceIndex: number
  /** 表格最终保留的合并区域；空数组表示全部拆分为普通单元格。 */
  readonly merges: readonly PptxTableMerge[]
}

export interface PptxTableGeometryEdit extends PptxSlideTableGeometryEdit {
  readonly slideIndex: number
}

export interface PptxSlideBoxEdit {
  readonly sourceIndex: number
  readonly box: PptxTextBoxGeometry
}

export interface PptxNewTextBox {
  readonly text: string
  readonly style?: PptxTextStyle
  readonly name?: string
  readonly box?: PptxTextBoxGeometry
  /** 新文本框外部超链接地址（http/https/mailto）。 */
  readonly hyperlink?: string
}

export interface PptxSlideImageEdit {
  readonly sourceIndex: number
  readonly dataUrl: string
}

export interface PptxSlideImageBoxEdit {
  readonly sourceIndex: number
  readonly box?: PptxTextBoxGeometry
  readonly rotation?: number
  readonly crop?: PptxImageCrop
  /** 图片外部超链接；null 表示移除链接。 */
  readonly hyperlink?: string | null
}

export interface PptxNewImage {
  readonly dataUrl: string
  readonly name?: string
  readonly box?: PptxTextBoxGeometry
  readonly rotation?: number
  readonly crop?: PptxImageCrop
  /** 新图片外部超链接地址（http/https/mailto）。 */
  readonly hyperlink?: string
}

export interface PptxNewTableCell {
  readonly row: number
  readonly col: number
  readonly text: string
  readonly style?: PptxTableCellStyle
}

export interface PptxNewTable {
  readonly name?: string
  readonly rowCount: number
  readonly colCount: number
  /** 各列宽度（EMU）；不传时按幻灯片宽度平均分配。 */
  readonly columnWidths?: readonly number[]
  /** 各行高度（EMU）；不传时按默认总高度平均分配。 */
  readonly rowHeights?: readonly number[]
  readonly merges?: readonly PptxTableMerge[]
  readonly cells: readonly PptxNewTableCell[]
  /** 新表格外部超链接地址（http/https/mailto）。 */
  readonly hyperlink?: string
}

export type PptxDeckSlide =
  | {
      readonly kind: 'keep' | 'copy'
      /** 原始文稿中的第几张幻灯片（1 基），复制时以它为源。 */
      readonly sourceIndex: number
      readonly textEdits?: readonly PptxSlideTextEdit[]
      readonly cellEdits?: readonly PptxSlideCellEdit[]
      /** 修改表格选中单元格的字体、对齐与底纹。 */
      readonly cellStyleEdits?: readonly PptxSlideTableCellStyleEdit[]
      /** 调整原有表格的行列结构；先于单元格文本编辑应用。 */
      readonly tableStructures?: readonly PptxSlideTableStructureEdit[]
      readonly tableGeometry?: readonly PptxSlideTableGeometryEdit[]
      /** 调整原有表格的合并单元格区域；在行列结构与几何之后应用。 */
      readonly tableMerges?: readonly PptxSlideTableMergesEdit[]
      /** 只调整文本框位置与尺寸，不改动文字与段落格式。 */
      readonly boxEdits?: readonly PptxSlideBoxEdit[]
      /** 要删除的原有文本框（按幻灯片 XML 中 `<p:sp>` 的 0 基序号）。 */
      readonly deletedTextSources?: readonly number[]
      /** 追加到该页末尾的新文本框。 */
      readonly addedTextBoxes?: readonly PptxNewTextBox[]
      /** 替换原有图片内容（按幻灯片 XML 中 `<p:pic>` 的 0 基序号）。 */
      readonly imageEdits?: readonly PptxSlideImageEdit[]
      /** 调整原有图片位置、尺寸、旋转与裁剪。 */
      readonly imageBoxEdits?: readonly PptxSlideImageBoxEdit[]
      /** 调整原有图片的前后层级；在删除与新增之前按原序号应用。 */
      readonly imageLayerMoves?: readonly PptxSlideLayerMove[]
      /** 要删除的原有图片（按 `<p:pic>` 的 0 基序号）。 */
      readonly deletedImageSources?: readonly number[]
      /** 追加到该页末尾的新图片。 */
      readonly addedImages?: readonly PptxNewImage[]
      /** 修改原有基础形状（矩形、圆角矩形、椭圆、箭头、直线）的样式、位置与旋转。 */
      readonly shapeEdits?: readonly PptxSlideShapeEdit[]
      /** 要删除的原有基础形状（按 `<p:sp>` 的 0 基序号）。 */
      readonly deletedShapeSources?: readonly number[]
      /** 追加到该页末尾的新基础形状。 */
      readonly addedShapes?: readonly PptxNewShape[]
      /** 追加到该页末尾的新表格。 */
      readonly addedTables?: readonly PptxNewTable[]
      /** 调整基础形状的前后层级；在删除与新增之前按原序号应用。 */
      readonly shapeLayerMoves?: readonly PptxSlideLayerMove[]
      /** 按页内文本形状改写全部文字 run 的字号/加粗/颜色（null 清除显式属性）。 */
      readonly textStyleEdits?: readonly PptxSlideTextStyleEdit[]
      /** 按段落与 run 下标改写富文本 run 的局部样式（null 清除显式属性）。 */
      readonly richTextEdits?: readonly PptxSlideRichTextEdit[]
      /** 第一层形状组合/取消组合操作，按数组顺序依次执行。 */
      readonly shapeGroupOps?: readonly PptxShapeGroupOp[]
      /** 整页替换对象动画时间轴；空数组表示清除本页动画。 */
      readonly animations?: readonly PptxTimelineEditItem[]
      /** 文本框自动适配设置变更。 */
      readonly textAutoFitEdits?: readonly PptxTextAutoFitChange[]
      /** 切换该页使用的版式路径。 */
      readonly layoutPath?: string
      /** 演讲备注；未传表示不改动，传空字符串表示清空。 */
      readonly notes?: string
      /** 幻灯片背景色；未传表示不改动，传 null 表示恢复沿用母版背景。 */
      readonly background?: string | null
      /** 幻灯片切换效果；未传表示不改动，传 null 表示取消切换效果。 */
      readonly transition?: PptxSlideTransition | null
      /** 是否在放映时隐藏；未传表示不改动。 */
      readonly hidden?: boolean
    }
  | {
      readonly kind: 'blank'
      readonly title: string
      readonly body?: string
      readonly titleStyle?: PptxTextStyle
      readonly bodyStyle?: PptxTextStyle
      readonly extraTextBoxes?: readonly PptxNewTextBox[]
      readonly extraImages?: readonly PptxNewImage[]
      readonly extraShapes?: readonly PptxNewShape[]
      readonly addedTables?: readonly PptxNewTable[]
      readonly background?: string | null
      readonly transition?: PptxSlideTransition | null
      readonly hidden?: boolean
      readonly notes?: string
    }

export interface PptxSlideSize {
  readonly cx: number
  readonly cy: number
}

export interface PptxContentEdits {
  readonly chartEdits?: readonly PptxChartEdit[]
  /** 新增/删除图表对象或切换图表类型。 */
  readonly chartObjectOps?: readonly PptxChartObjectOp[]
  readonly textEdits?: readonly PptxTextEdit[]
  readonly cellEdits?: readonly PptxTableCellEdit[]
  readonly cellStyleEdits?: readonly PptxTableCellStyleEdit[]
  readonly tableStructures?: readonly PptxSlideTableStructureEdit[]
  readonly tableGeometry?: readonly PptxSlideTableGeometryEdit[]
  readonly tableMerges?: readonly PptxSlideTableMergesEdit[]
  /** 按页替换对象动画时间轴；空数组表示清除该页动画。 */
  readonly slideAnimations?: readonly PptxSlideAnimationsEdit[]
  /** 文本框自动适配设置变更（普通逐页通道）。 */
  readonly textAutoFitEdits?: readonly PptxSlideTextAutoFitEdit[]
  /** 整份演示文稿的幻灯片结构计划；提供时按它重建顺序，支持新增、复制、删除与排序。 */
  readonly deck?: readonly PptxDeckSlide[]
  /** 幻灯片页面尺寸（EMU）；提供时按比例缩放全部页面内容并更新页面宽高。 */
  readonly slideSize?: PptxSlideSize
}

export interface PptxPatchResult {
  readonly bytes?: Uint8Array
  readonly changed: number
  readonly reason?: PptxPatchReason
}

function blockStyle(shape: PptxTextShape): PptxTextStyleState {
  const firstParagraph = shape.paragraphs[0]
  const firstRun = firstParagraph?.runs[0]
  return {
    fontSizePt: firstRun?.sizePt ?? 18,
    bold: firstRun?.bold ?? false,
    italic: firstRun?.italic ?? false,
    underline: firstRun?.underline ?? false,
    strike: firstRun?.strike ?? false,
    fontFamily: firstRun?.fontFamily ?? '',
    letterSpacingPt: firstRun?.letterSpacingPt ?? 0,
    color: firstRun?.color ?? '#111827',
    highlight: firstRun?.highlight ?? null,
    align: firstParagraph?.align ?? 'left',
    verticalAlign: shape.alignY,
    lineSpacing: firstParagraph?.lineSpacing ?? 100,
    bullet: firstParagraph?.bulletStyle ?? 'none',
  }
}

/** 把用户的样式改动写到段落对齐与每个文本 run 上,未改的字段保持原样。 */
function applyTextStyle(doc: Document, txBody: Element, style: PptxTextStyle): void {
  const paragraphs = Array.from(txBody.children).filter((el) => el.localName === 'p')
  const fontSize =
    typeof style.fontSizePt === 'number' && Number.isFinite(style.fontSizePt)
      ? Math.max(1, Math.min(400, style.fontSizePt))
      : null
  const color =
    typeof style.color === 'string' && /^#[0-9a-fA-F]{6}$/.test(style.color)
      ? style.color.slice(1).toUpperCase()
      : null
  const clearHighlight = style.highlight === null || style.highlight === ''
  const highlight =
    typeof style.highlight === 'string' && /^#[0-9a-fA-F]{6}$/.test(style.highlight)
      ? style.highlight.slice(1).toUpperCase()
      : null
  const fontFamily =
    typeof style.fontFamily === 'string'
      ? style.fontFamily
          .replace(/["\r\n]/g, '')
          .trim()
          .slice(0, 80)
      : null
  const letterSpacing =
    typeof style.letterSpacingPt === 'number' && Number.isFinite(style.letterSpacingPt)
      ? Math.round(Math.max(-100, Math.min(100, style.letterSpacingPt)) * 100)
      : null
  const align =
    style.align === 'center'
      ? 'ctr'
      : style.align === 'right'
        ? 'r'
        : style.align === 'justify'
          ? 'just'
          : style.align === 'left'
            ? 'l'
            : null
  const lineSpacing =
    typeof style.lineSpacing === 'number' && Number.isFinite(style.lineSpacing)
      ? Math.max(50, Math.min(400, style.lineSpacing))
      : null
  const bullet =
    style.bullet === 'none' || style.bullet === 'dot' || style.bullet === 'dash'
      ? style.bullet
      : null
  const verticalAnchor =
    style.verticalAlign === 'center'
      ? 'ctr'
      : style.verticalAlign === 'bottom'
        ? 'b'
        : style.verticalAlign === 'top'
          ? 't'
          : null
  if (verticalAnchor) {
    let bodyPr = Array.from(txBody.children).find((el) => el.localName === 'bodyPr')
    if (!bodyPr) {
      bodyPr = doc.createElementNS(A_NS, 'a:bodyPr')
      txBody.insertBefore(bodyPr, txBody.firstChild)
    }
    bodyPr.setAttribute('anchor', verticalAnchor)
  }

  for (const paragraph of paragraphs) {
    let pPr = Array.from(paragraph.children).find((el) => el.localName === 'pPr')
    if ((align || lineSpacing !== null || bullet !== null) && !pPr) {
      pPr = doc.createElementNS(A_NS, 'a:pPr')
      paragraph.insertBefore(pPr, paragraph.firstChild)
    }
    if (pPr) {
      if (align) pPr.setAttribute('algn', align)
      if (lineSpacing !== null) {
        for (const child of Array.from(pPr.children)) {
          if (child.localName === 'lnSpc') pPr.removeChild(child)
        }
        const lnSpc = doc.createElementNS(A_NS, 'a:lnSpc')
        const spcPct = doc.createElementNS(A_NS, 'a:spcPct')
        spcPct.setAttribute('val', String(Math.round(lineSpacing * 1000)))
        lnSpc.appendChild(spcPct)
        pPr.insertBefore(lnSpc, pPr.firstChild)
      }
      if (bullet !== null) {
        for (const child of Array.from(pPr.children)) {
          if (
            child.localName === 'buNone' ||
            child.localName === 'buAutoNum' ||
            child.localName === 'buChar' ||
            child.localName === 'buBlip' ||
            child.localName === 'buFont'
          ) {
            pPr.removeChild(child)
          }
        }
        const anchor =
          Array.from(pPr.children).find(
            (child) =>
              child.localName === 'tabLst' ||
              child.localName === 'defRPr' ||
              child.localName === 'extLst',
          ) ?? null
        if (bullet === 'none') {
          pPr.removeAttribute('marL')
          pPr.removeAttribute('indent')
          pPr.insertBefore(doc.createElementNS(A_NS, 'a:buNone'), anchor)
        } else {
          pPr.setAttribute('marL', '342900')
          pPr.setAttribute('indent', '-342900')
          const buFont = doc.createElementNS(A_NS, 'a:buFont')
          buFont.setAttribute('typeface', 'HarmonyOS Sans SC')
          const buChar = doc.createElementNS(A_NS, 'a:buChar')
          buChar.setAttribute('char', bullet === 'dot' ? '•' : '–')
          pPr.insertBefore(buFont, anchor)
          pPr.insertBefore(buChar, anchor)
        }
      }
    }
    for (const run of Array.from(paragraph.children)) {
      if (run.localName !== 'r') continue
      let rPr = Array.from(run.children).find((el) => el.localName === 'rPr')
      if (!rPr) {
        rPr = doc.createElementNS(A_NS, 'a:rPr')
        run.insertBefore(rPr, run.firstChild)
      }
      if (fontSize !== null) rPr.setAttribute('sz', String(Math.round(fontSize * 100)))
      if (typeof style.bold === 'boolean') rPr.setAttribute('b', style.bold ? '1' : '0')
      if (typeof style.italic === 'boolean') rPr.setAttribute('i', style.italic ? '1' : '0')
      if (typeof style.underline === 'boolean') {
        rPr.setAttribute('u', style.underline ? 'sng' : 'none')
      }
      if (typeof style.strike === 'boolean') {
        rPr.setAttribute('strike', style.strike ? 'sngStrike' : 'noStrike')
      }
      if (letterSpacing !== null) rPr.setAttribute('spc', String(letterSpacing))
      if (fontFamily !== null) {
        for (const child of Array.from(rPr.children)) {
          if (child.localName === 'latin' || child.localName === 'ea') rPr.removeChild(child)
        }
        if (fontFamily) {
          const fontAnchor = Array.from(rPr.children).find((el) =>
            ['cs', 'sym', 'hlinkClick', 'hlinkMouseOver', 'rtl', 'extLst'].includes(el.localName),
          )
          for (const tag of ['latin', 'ea']) {
            const font = doc.createElementNS(A_NS, `a:${tag}`)
            font.setAttribute('typeface', fontFamily)
            if (fontAnchor) rPr.insertBefore(font, fontAnchor)
            else rPr.appendChild(font)
          }
        }
      }
      if (color) {
        for (const child of Array.from(rPr.children)) {
          if (
            child.localName === 'solidFill' ||
            child.localName === 'gradFill' ||
            child.localName === 'noFill' ||
            child.localName === 'pattFill' ||
            child.localName === 'blipFill' ||
            child.localName === 'grpFill'
          ) {
            rPr.removeChild(child)
          }
        }
        const solidFill = doc.createElementNS(A_NS, 'a:solidFill')
        const srgbClr = doc.createElementNS(A_NS, 'a:srgbClr')
        srgbClr.setAttribute('val', color)
        solidFill.appendChild(srgbClr)
        const laterNames = new Set([
          'effectLst',
          'effectDag',
          'highlight',
          'uLnTx',
          'uLn',
          'uFillTx',
          'uFill',
          'latin',
          'ea',
          'cs',
          'sym',
          'hlinkClick',
          'hlinkMouseOver',
          'rtl',
          'extLst',
        ])
        const before = Array.from(rPr.children).find((el) => laterNames.has(el.localName))
        if (before) rPr.insertBefore(solidFill, before)
        else rPr.appendChild(solidFill)
      }
      if (highlight || clearHighlight) {
        for (const child of Array.from(rPr.children)) {
          if (child.localName === 'highlight') rPr.removeChild(child)
        }
        if (highlight) {
          const hl = doc.createElementNS(A_NS, 'a:highlight')
          const srgb = doc.createElementNS(A_NS, 'a:srgbClr')
          srgb.setAttribute('val', highlight)
          hl.appendChild(srgb)
          const beforeHl = Array.from(rPr.children).find((el) =>
            [
              'uLnTx',
              'uLn',
              'uFillTx',
              'uFill',
              'latin',
              'ea',
              'cs',
              'sym',
              'hlinkClick',
              'hlinkMouseOver',
              'rtl',
              'extLst',
            ].includes(el.localName),
          )
          if (beforeHl) rPr.insertBefore(hl, beforeHl)
          else rPr.appendChild(hl)
        }
      }
    }
  }
}

function normalizeTextBoxGeometry(
  box: PptxTextBoxGeometry | undefined,
): PptxTextBoxGeometry | null {
  if (!box) return null
  const values = [box.x, box.y, box.w, box.h]
  if (!values.every((value) => Number.isFinite(value))) return null
  const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value))
  return {
    x: Math.round(clamp(box.x, 0, 1) * 1e8) / 1e8,
    y: Math.round(clamp(box.y, 0, 1) * 1e8) / 1e8,
    w: Math.round(clamp(box.w, 0.01, 1) * 1e8) / 1e8,
    h: Math.round(clamp(box.h, 0.01, 1) * 1e8) / 1e8,
  }
}

/** 把相对比例的位置与尺寸写到形状的 `<a:xfrm>`，保留旋转/翻转等原有属性。 */
function applyTextBoxGeometry(
  doc: Document,
  sp: Element,
  box: PptxTextBoxGeometry,
  cx: number,
  cy: number,
): PptxPatchReason | null {
  const normalized = normalizeTextBoxGeometry(box)
  if (!normalized) return 'xml-failed'
  const spPr = directChildren(sp, 'spPr')[0]
  if (!spPr) return 'xml-failed'
  let xfrm = directChildren(spPr, 'xfrm')[0]
  if (!xfrm) {
    xfrm = doc.createElementNS(A_NS, 'a:xfrm')
    spPr.insertBefore(xfrm, spPr.firstChild)
  }
  let off = directChildren(xfrm, 'off')[0]
  if (!off) {
    off = doc.createElementNS(A_NS, 'a:off')
    xfrm.insertBefore(off, xfrm.firstChild)
  }
  let ext = directChildren(xfrm, 'ext')[0]
  if (!ext) {
    ext = doc.createElementNS(A_NS, 'a:ext')
    xfrm.appendChild(ext)
  }
  off.setAttribute('x', String(Math.round(normalized.x * cx)))
  off.setAttribute('y', String(Math.round(normalized.y * cy)))
  ext.setAttribute('cx', String(Math.max(1, Math.round(normalized.w * cx))))
  ext.setAttribute('cy', String(Math.max(1, Math.round(normalized.h * cy))))
  return null
}

const IMAGE_REL_TYPE = OFFICE_IMAGE_REL_TYPE

type ParsedPptxImage = ParsedOfficeImage
const parsePptxImageDataUrl = parseOfficeImageDataUrl

function imageBoxFromAspect(imageAspect: number, cx: number, cy: number): PptxTextBoxGeometry {
  const slideAspect = cx > 0 && cy > 0 ? cx / cy : 16 / 9
  let w = 0.5
  let h = 0.5
  if (imageAspect > slideAspect) h = (w * slideAspect) / imageAspect
  else w = (h * imageAspect) / slideAspect
  return {
    x: Math.round((0.5 - w / 2) * 10000) / 10000,
    y: Math.round((0.5 - h / 2) * 10000) / 10000,
    w: Math.round(w * 10000) / 10000,
    h: Math.round(h * 10000) / 10000,
  }
}

/** 按图片真实宽高比在幻灯片中部给出默认位置与尺寸，供编辑面板预填。 */
export function defaultPptxImageBox(
  dataUrl: string,
  cx = 12192000,
  cy = 6858000,
): PptxTextBoxGeometry {
  const parsed = parsePptxImageDataUrl(dataUrl)
  const aspect = parsed && parsed.height > 0 ? parsed.width / parsed.height : 1
  return imageBoxFromAspect(aspect, cx, cy)
}

function storeImageAsset(zip: JSZip, state: PptxImageWriteState, image: ParsedPptxImage): string {
  let path = ''
  do {
    path = `ppt/media/image${state.nextMediaNumber++}.${image.ext}`
  } while (zip.file(path))
  zip.file(path, image.bytes)
  state.defaults.set(image.ext, image.mime)
  return path
}

function addImageRelationship(
  raw: string | undefined,
  mediaPath: string,
): { rels: string; rid: string } | null {
  const fallback = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="${REL_NS}"/>`
  const source = raw ?? fallback
  const doc = parseXml(source)
  if (!doc) return null
  const root = doc.documentElement
  const usedRids = new Set<string>()
  let maxRid = 0
  for (const rel of descendants(root, 'Relationship')) {
    const id = rel.getAttribute('Id') ?? ''
    if (id) usedRids.add(id)
    const numeric = /^rId(\d+)$/.exec(id)
    if (numeric?.[1]) maxRid = Math.max(maxRid, Number(numeric[1]))
  }
  let nextRid = maxRid + 1
  while (usedRids.has(`rId${nextRid}`)) nextRid += 1
  const rid = `rId${nextRid}`
  const rel = doc.createElementNS(REL_NS, 'Relationship')
  rel.setAttribute('Id', rid)
  rel.setAttribute('Type', IMAGE_REL_TYPE)
  rel.setAttribute('Target', relativePartTarget('ppt/slides', mediaPath))
  root.appendChild(rel)
  return { rels: serializeXml(doc, source), rid }
}

function normalizePptxHyperlink(value: string | null): string | null | undefined {
  if (value === null) return null
  const trimmed = value.trim()
  if (!trimmed) return null
  if (!/^(https?:\/\/|mailto:)\S+$/i.test(trimmed)) return undefined
  return trimmed
}

function addHyperlinkRelationship(
  raw: string | undefined,
  target: string,
): { rels: string; rid: string } | null {
  const fallback = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="${REL_NS}"/>`
  const source = raw ?? fallback
  const doc = parseXml(source)
  if (!doc) return null
  const root = doc.documentElement
  const usedRids = new Set<string>()
  let maxRid = 0
  for (const rel of descendants(root, 'Relationship')) {
    const id = rel.getAttribute('Id') ?? ''
    if (id) usedRids.add(id)
    const numeric = /^rId(\d+)$/.exec(id)
    if (numeric?.[1]) maxRid = Math.max(maxRid, Number(numeric[1]))
  }
  let nextRid = maxRid + 1
  while (usedRids.has(`rId${nextRid}`)) nextRid += 1
  const rid = `rId${nextRid}`
  const rel = doc.createElementNS(REL_NS, 'Relationship')
  rel.setAttribute('Id', rid)
  rel.setAttribute('Type', HYPERLINK_REL_TYPE)
  rel.setAttribute('Target', target)
  rel.setAttribute('TargetMode', 'External')
  root.appendChild(rel)
  return { rels: serializeXml(doc, source), rid }
}

function normalizeImageRotation(value: number | undefined): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return 0
  return Math.round(Math.min(360, Math.max(-360, value)) * 100) / 100
}

function normalizeImageCrop(crop: PptxImageCrop | undefined): PptxImageCrop {
  const side = (value: number | undefined): number => {
    if (typeof value !== 'number' || !Number.isFinite(value)) return 0
    return Math.round(Math.min(0.98, Math.max(0, value)) * 10000) / 10000
  }
  const left = side(crop?.left)
  const top = side(crop?.top)
  let right = side(crop?.right)
  let bottom = side(crop?.bottom)
  if (left + right > 0.98) right = Math.round((0.98 - left) * 10000) / 10000
  if (top + bottom > 0.98) bottom = Math.round((0.98 - top) * 10000) / 10000
  return { left, top, right, bottom }
}

function imageCropIsEmpty(crop: PptxImageCrop): boolean {
  return crop.left === 0 && crop.top === 0 && crop.right === 0 && crop.bottom === 0
}

function setPictureRotation(doc: Document, pic: Element, rotation: number): PptxPatchReason | null {
  const spPr = directChildren(pic, 'spPr')[0]
  if (!spPr) return 'xml-failed'
  let xfrm = directChildren(spPr, 'xfrm')[0]
  if (!xfrm) {
    xfrm = doc.createElementNS(A_NS, 'a:xfrm')
    spPr.insertBefore(xfrm, spPr.firstChild)
  }
  const normalized = normalizeImageRotation(rotation)
  if (normalized === 0) xfrm.removeAttribute('rot')
  else xfrm.setAttribute('rot', String(Math.round(normalized * 60000)))
  return null
}

function setPictureCrop(doc: Document, pic: Element, crop: PptxImageCrop): PptxPatchReason | null {
  const blipFill = directChildren(pic, 'blipFill')[0]
  if (!blipFill) return 'xml-failed'
  let rect = directChildren(blipFill, 'srcRect')[0]
  const normalized = normalizeImageCrop(crop)
  if (imageCropIsEmpty(normalized)) {
    if (rect) blipFill.removeChild(rect)
    return null
  }
  if (!rect) {
    rect = doc.createElementNS(A_NS, 'a:srcRect')
    const blip = directChildren(blipFill, 'blip')[0]
    if (blip?.nextSibling) blipFill.insertBefore(rect, blip.nextSibling)
    else blipFill.appendChild(rect)
  }
  rect.setAttribute('l', String(Math.round(normalized.left * 100000)))
  rect.setAttribute('t', String(Math.round(normalized.top * 100000)))
  rect.setAttribute('r', String(Math.round(normalized.right * 100000)))
  rect.setAttribute('b', String(Math.round(normalized.bottom * 100000)))
  return null
}

interface PptxImageWriteState {
  nextMediaNumber: number
  readonly defaults: Map<string, string>
}

interface PptxResolvedAddedImage {
  readonly rid: string
  readonly name?: string
  readonly box: PptxTextBoxGeometry
  readonly rotation: number
  readonly crop: PptxImageCrop
  readonly hyperlinkRid: string | null
}

interface PptxSlideImageOps {
  readonly replacements: ReadonlyMap<number, string>
  readonly deletedSources: ReadonlySet<number>
  readonly boxEdits: readonly PptxSlideImageBoxEdit[]
  readonly hyperlinkRids?: ReadonlyMap<number, string | null>
  readonly layerMoves?: readonly PptxSlideLayerMove[]
  readonly added: readonly PptxResolvedAddedImage[]
}

interface PptxSlideImageSpec {
  readonly imageEdits?: readonly PptxSlideImageEdit[]
  readonly imageBoxEdits?: readonly PptxSlideImageBoxEdit[]
  readonly imageLayerMoves?: readonly PptxSlideLayerMove[]
  readonly deletedImageSources?: readonly number[]
  readonly addedImages?: readonly PptxNewImage[]
}

function prepareSlideImages(
  zip: JSZip,
  state: PptxImageWriteState,
  rawRels: string | undefined,
  spec: PptxSlideImageSpec,
  cx: number,
  cy: number,
):
  | { readonly ops: PptxSlideImageOps; readonly rels?: string; readonly count: number }
  | { readonly error: PptxPatchReason } {
  const imageEdits = spec.imageEdits ?? []
  const addedImages = spec.addedImages ?? []
  const deleted = spec.deletedImageSources ?? []
  const boxEdits = spec.imageBoxEdits ?? []
  const layerMoves = spec.imageLayerMoves ?? []
  const count =
    imageEdits.length + addedImages.length + deleted.length + boxEdits.length + layerMoves.length
  let rels = rawRels
  let relsChanged = false
  const replacements = new Map<number, string>()
  const hyperlinkRids = new Map<number, string | null>()
  const added: PptxResolvedAddedImage[] = []
  for (const edit of imageEdits) {
    const parsed = parsePptxImageDataUrl(edit.dataUrl)
    if (!parsed) return { error: 'image-invalid' }
    const mediaPath = storeImageAsset(zip, state, parsed)
    const relation = addImageRelationship(rels, mediaPath)
    if (!relation) return { error: 'xml-failed' }
    rels = relation.rels
    relsChanged = true
    replacements.set(edit.sourceIndex, relation.rid)
  }
  for (const edit of boxEdits) {
    if (edit.hyperlink === undefined) continue
    const normalized = normalizePptxHyperlink(edit.hyperlink)
    if (normalized === undefined) return { error: 'hyperlink-invalid' }
    if (normalized === null) {
      hyperlinkRids.set(edit.sourceIndex, null)
      continue
    }
    const addedLink = addHyperlinkRelationship(rels, normalized)
    if (!addedLink) return { error: 'xml-failed' }
    rels = addedLink.rels
    relsChanged = true
    hyperlinkRids.set(edit.sourceIndex, addedLink.rid)
  }
  for (const item of addedImages) {
    const parsed = parsePptxImageDataUrl(item.dataUrl)
    if (!parsed) return { error: 'image-invalid' }
    const mediaPath = storeImageAsset(zip, state, parsed)
    const relation = addImageRelationship(rels, mediaPath)
    if (!relation) return { error: 'xml-failed' }
    rels = relation.rels
    relsChanged = true
    let hyperlinkRid: string | null = null
    if (item.hyperlink !== undefined) {
      const normalized = normalizePptxHyperlink(item.hyperlink)
      if (normalized === undefined) return { error: 'hyperlink-invalid' }
      if (normalized !== null) {
        const addedLink = addHyperlinkRelationship(rels, normalized)
        if (!addedLink) return { error: 'xml-failed' }
        rels = addedLink.rels
        hyperlinkRid = addedLink.rid
      }
    }
    const box =
      normalizeTextBoxGeometry(item.box) ?? imageBoxFromAspect(parsed.width / parsed.height, cx, cy)
    added.push({
      rid: relation.rid,
      name: item.name,
      box,
      rotation: normalizeImageRotation(item.rotation),
      crop: normalizeImageCrop(item.crop),
      hyperlinkRid,
    })
  }
  return {
    ops: {
      replacements,
      deletedSources: new Set(deleted),
      boxEdits,
      ...(hyperlinkRids.size > 0 ? { hyperlinkRids } : {}),
      ...(layerMoves.length > 0 ? { layerMoves } : {}),
      added,
    },
    ...(relsChanged ? { rels } : {}),
    count,
  }
}

function nextImageName(existing: ReadonlySet<string>): string {
  let ordinal = 1
  while (existing.has(`图片 ${ordinal}`)) ordinal += 1
  return `图片 ${ordinal}`
}

function buildPictureElement(
  doc: Document,
  id: number,
  name: string,
  rid: string,
  box: PptxTextBoxGeometry,
  cx: number,
  cy: number,
  rotation = 0,
  crop?: PptxImageCrop,
  hyperlinkRid: string | null = null,
): Element {
  const normalized = normalizeTextBoxGeometry(box) ?? { x: 0.25, y: 0.25, w: 0.5, h: 0.5 }
  const el = (ns: string, tag: string): Element => doc.createElementNS(ns, tag)
  const pic = el(P_NS, 'p:pic')
  const nvPicPr = el(P_NS, 'p:nvPicPr')
  const cNvPr = el(P_NS, 'p:cNvPr')
  cNvPr.setAttribute('id', String(id))
  cNvPr.setAttribute('name', name)
  if (hyperlinkRid) {
    const hlink = el(A_NS, 'a:hlinkClick')
    hlink.setAttributeNS(R_NS, 'r:id', hyperlinkRid)
    cNvPr.appendChild(hlink)
  }
  const cNvPicPr = el(P_NS, 'p:cNvPicPr')
  const picLocks = el(A_NS, 'a:picLocks')
  picLocks.setAttribute('noChangeAspect', '1')
  cNvPicPr.appendChild(picLocks)
  nvPicPr.appendChild(cNvPr)
  nvPicPr.appendChild(cNvPicPr)
  nvPicPr.appendChild(el(P_NS, 'p:nvPr'))
  const blipFill = el(P_NS, 'p:blipFill')
  const blip = el(A_NS, 'a:blip')
  blip.setAttributeNS(R_NS, 'r:embed', rid)
  const normalizedCrop = normalizeImageCrop(crop)
  if (!imageCropIsEmpty(normalizedCrop)) {
    const srcRect = el(A_NS, 'a:srcRect')
    srcRect.setAttribute('l', String(Math.round(normalizedCrop.left * 100000)))
    srcRect.setAttribute('t', String(Math.round(normalizedCrop.top * 100000)))
    srcRect.setAttribute('r', String(Math.round(normalizedCrop.right * 100000)))
    srcRect.setAttribute('b', String(Math.round(normalizedCrop.bottom * 100000)))
    blipFill.appendChild(blip)
    blipFill.appendChild(srcRect)
  } else {
    blipFill.appendChild(blip)
  }
  const stretch = el(A_NS, 'a:stretch')
  stretch.appendChild(el(A_NS, 'a:fillRect'))
  blipFill.appendChild(stretch)
  const spPr = el(P_NS, 'p:spPr')
  const xfrm = el(A_NS, 'a:xfrm')
  const normalizedRotation = normalizeImageRotation(rotation)
  if (normalizedRotation !== 0) {
    xfrm.setAttribute('rot', String(Math.round(normalizedRotation * 60000)))
  }
  const off = el(A_NS, 'a:off')
  off.setAttribute('x', String(Math.round(normalized.x * cx)))
  off.setAttribute('y', String(Math.round(normalized.y * cy)))
  const ext = el(A_NS, 'a:ext')
  ext.setAttribute('cx', String(Math.max(1, Math.round(normalized.w * cx))))
  ext.setAttribute('cy', String(Math.max(1, Math.round(normalized.h * cy))))
  xfrm.appendChild(off)
  xfrm.appendChild(ext)
  const prstGeom = el(A_NS, 'a:prstGeom')
  prstGeom.setAttribute('prst', 'rect')
  prstGeom.appendChild(el(A_NS, 'a:avLst'))
  spPr.appendChild(xfrm)
  spPr.appendChild(prstGeom)
  pic.appendChild(nvPicPr)
  pic.appendChild(blipFill)
  pic.appendChild(spPr)
  return pic
}

function applySlideImageOps(
  doc: Document,
  ops: PptxSlideImageOps,
  cx: number,
  cy: number,
): PptxPatchReason | null {
  const pics = descendants(doc.documentElement, 'pic')
  const toRemove: Element[] = []
  for (const sourceIndex of ops.deletedSources) {
    const pic = pics[sourceIndex]
    if (!pic) return 'image-missing'
    if (ops.replacements.has(sourceIndex)) return 'image-missing'
    if (ops.boxEdits.some((edit) => edit.sourceIndex === sourceIndex)) return 'image-missing'
    if (ops.layerMoves?.some((move) => move.sourceIndex === sourceIndex)) return 'image-missing'
    toRemove.push(pic)
  }
  if (ops.layerMoves && ops.layerMoves.length > 0) {
    for (const move of ops.layerMoves) {
      if (!pics[move.sourceIndex]) return 'image-missing'
    }
  }
  for (const [sourceIndex, rid] of ops.replacements) {
    const pic = pics[sourceIndex]
    if (!pic) return 'image-missing'
    const blip = descendants(pic, 'blip')[0]
    if (!blip) return 'image-missing'
    blip.setAttributeNS(R_NS, 'r:embed', rid)
  }
  for (const edit of ops.boxEdits) {
    const pic = pics[edit.sourceIndex]
    if (!pic) return 'image-missing'
    if (edit.box) {
      const error = applyTextBoxGeometry(doc, pic, edit.box, cx, cy)
      if (error) return error
    }
    if (edit.rotation !== undefined) {
      const error = setPictureRotation(doc, pic, edit.rotation)
      if (error) return error
    }
    if (edit.crop !== undefined) {
      const error = setPictureCrop(doc, pic, edit.crop)
      if (error) return error
    }
    if (edit.hyperlink !== undefined) {
      if (!setShapeHyperlink(doc, pic, ops.hyperlinkRids?.get(edit.sourceIndex) ?? null)) {
        return 'xml-failed'
      }
    }
  }
  if (ops.layerMoves && ops.layerMoves.length > 0) {
    const legacyMoves = ops.layerMoves.filter((move): move is PptxLegacyLayerMove => 'to' in move)
    const layerError = moveElementLayer(doc, pics, legacyMoves)
    if (layerError) return layerError
  }
  if (ops.added.length > 0) {
    const spTree = descendants(doc.documentElement, 'spTree')[0]
    if (!spTree) return 'slide-missing'
    let maxId = 1
    const names = new Set<string>()
    for (const cNvPr of descendants(doc.documentElement, 'cNvPr')) {
      const numeric = Number.parseInt(cNvPr.getAttribute('id') ?? '', 10)
      if (Number.isFinite(numeric)) maxId = Math.max(maxId, numeric)
      const existingName = cNvPr.getAttribute('name')
      if (existingName) names.add(existingName)
    }
    const extLst = directChildren(spTree, 'extLst')[0] ?? null
    for (const item of ops.added) {
      const id = ++maxId
      const requestedName = item.name?.trim()
      const name = requestedName && !names.has(requestedName) ? requestedName : nextImageName(names)
      names.add(name)
      const element = buildPictureElement(
        doc,
        id,
        name,
        item.rid,
        item.box,
        cx,
        cy,
        item.rotation,
        item.crop,
        item.hyperlinkRid,
      )
      if (extLst) spTree.insertBefore(element, extLst)
      else spTree.appendChild(element)
    }
  }
  for (const pic of toRemove) pic.parentNode?.removeChild(pic)
  return null
}

function shapeText(shape: PptxTextShape): string {
  return shape.paragraphs
    .map((paragraph) => paragraph.runs.map((run) => run.text).join(''))
    .join('\n')
}

function isTextShape(shape: PptxVisualSlide['shapes'][number]): shape is PptxTextShape {
  return shape.kind === 'text'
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

function parseXml(xml: string): Document | null {
  return parseOfficeXml(xml)
}

function descendants(root: Element | Document, localName: string): Element[] {
  return Array.from(root.getElementsByTagName('*')).filter((el) => el.localName === localName)
}

function directChildren(root: Element, localName: string): Element[] {
  return Array.from(root.children).filter((el) => el.localName === localName)
}

function serializeXml(doc: Document, originalXml: string): string {
  const serialized = serializeOfficeXml(doc)
  const declaration = /^<\?xml[^>]*\?>/.exec(originalXml.trimStart())?.[0]
  if (declaration && !serialized.trimStart().startsWith('<?xml')) {
    return `${declaration}\n${serialized}`
  }
  return serialized
}

function rewriteParagraphTexts(doc: Document, txBody: Element, text: string): void {
  const desired = text.split('\n')
  const existing = Array.from(txBody.children).filter((el) => el.localName === 'p')
  const template = (existing[0] ?? existing[existing.length - 1] ?? null)?.cloneNode(
    true,
  ) as Element | null

  const ensureParagraph = (): Element => {
    if (template) {
      const cloned = template.cloneNode(true) as Element
      txBody.appendChild(cloned)
      return cloned
    }
    const created = doc.createElementNS(A_NS, 'a:p')
    txBody.appendChild(created)
    return created
  }

  if (existing.length === 0 && desired.length > 0) {
    existing.push(ensureParagraph())
  }

  for (let index = 0; index < desired.length; index += 1) {
    const paragraph = existing[index] ?? ensureParagraph()
    if (!existing[index]) existing.push(paragraph)
    const line = desired[index] ?? ''
    const firstRun = Array.from(paragraph.children).find((el) => el.localName === 'r')
    const runProps = firstRun
      ? (Array.from(firstRun.children)
          .find((el) => el.localName === 'rPr')
          ?.cloneNode(true) as Element | undefined)
      : undefined

    for (const child of Array.from(paragraph.children)) {
      if (child.localName === 'r' || child.localName === 'br' || child.localName === 'fld') {
        paragraph.removeChild(child)
      }
    }

    if (line.length > 0) {
      const run = doc.createElementNS(A_NS, 'a:r')
      if (runProps) run.appendChild(runProps.cloneNode(true))
      const textEl = doc.createElementNS(A_NS, 'a:t')
      // 仅在首尾有空白的段落实写 xml:space="preserve"，普通文本保持与常见生成器一致的 <a:t> 形态。
      if (/^\s|\s$/.test(line)) textEl.setAttribute('xml:space', 'preserve')
      textEl.textContent = line
      run.appendChild(textEl)
      paragraph.appendChild(run)
    }
  }

  for (let index = desired.length; index < existing.length; index += 1) {
    const extra = existing[index]
    if (extra?.parentNode === txBody) txBody.removeChild(extra)
  }
}

/**
 * 从 pptx 中提取可编辑的文本形状（每张幻灯片的 `<p:sp>` 文本与段落），
 * 与 `pptx-visual-parser` 共用同一份解析器，避免出现第二套演示文稿判型。
 */
function seedFraction(value: number): number {
  return Math.round(value * 1e8) / 1e8
}

export async function extractPptxEditorSeed(buffer: ArrayBuffer): Promise<PptxEditorSeed> {
  let deck
  try {
    deck = await parsePptxVisual(buffer)
  } catch {
    return { slides: [], reason: 'zip-failed' }
  }
  if (deck.slides.length === 0) {
    return {
      slides: [],
      reason: 'no-slides',
      ...(deck.slideSizeMissing ? { slideSizeMissing: true } : {}),
      ...(deck.slideSizeType ? { slideSizeType: deck.slideSizeType } : {}),
      ...(deck.presentationMissing ? { presentationMissing: true } : {}),
    }
  }
  const slides: PptxEditableSlide[] = deck.slides.map((slide) => {
    let textOrdinal = 0
    let tableOrdinal = 0
    let imageOrdinal = 0
    let chartOrdinal = 0
    let shapeOrdinal = 0
    const blocks: PptxEditableTextBlock[] = []
    const tables: PptxEditableTable[] = []
    const images: PptxEditableImage[] = []
    const charts: PptxEditableChart[] = []
    const shapes: PptxEditableShape[] = []
    for (const shape of slide.shapes) {
      if (isTextShape(shape)) {
        if (typeof shape.sourceIndex !== 'number') continue
        textOrdinal += 1
        blocks.push({
          id: `${slide.index}:${shape.sourceIndex}`,
          slideIndex: slide.index,
          sourceIndex: shape.sourceIndex,
          name: shape.name?.trim() || `文本 ${textOrdinal}`,
          text: shapeText(shape),
          paragraphCount: shape.paragraphs.length,
          style: blockStyle(shape),
          ...(shape.richRuns
            ? { richRuns: shape.richRuns.map((run) => ({ ...run, explicit: { ...run.explicit } })) }
            : {}),
          box: {
            x: seedFraction(shape.x),
            y: seedFraction(shape.y),
            w: seedFraction(shape.w),
            h: seedFraction(shape.h),
          },
          fill: shape.fill ?? null,
          line: shape.line ?? null,
          ...(shape.hyperlink ? { hyperlink: shape.hyperlink } : {}),
          ...(shape.autoFit ? { autoFit: shape.autoFit } : {}),
        })
        continue
      }
      if (shape.kind === 'image') {
        if (typeof shape.sourceIndex !== 'number') continue
        imageOrdinal += 1
        images.push({
          id: `${slide.index}:image:${shape.sourceIndex}`,
          slideIndex: slide.index,
          sourceIndex: shape.sourceIndex,
          name: shape.name?.trim() || `图片 ${imageOrdinal}`,
          src: shape.src,
          ...(shape.mediaPath ? { mediaPath: shape.mediaPath } : {}),
          box: {
            x: seedFraction(shape.x),
            y: seedFraction(shape.y),
            w: seedFraction(shape.w),
            h: seedFraction(shape.h),
          },
          rotation: Math.round((shape.rotation ?? 0) * 100) / 100,
          crop: normalizeImageCrop(shape.crop),
          ...(shape.hyperlink ? { hyperlink: shape.hyperlink } : {}),
        })
        continue
      }
      if (shape.kind === 'shape') {
        if (typeof shape.sourceIndex !== 'number') continue
        shapeOrdinal += 1
        shapes.push({
          id: `${slide.index}:shape:${shapeOrdinal}`,
          slideIndex: slide.index,
          sourceIndex: shape.sourceIndex,
          name: shape.name?.trim() || `形状 ${shapeOrdinal}`,
          preset: shape.preset,
          fill: shape.fillGradient ? null : (shape.fill ?? null),
          ...(shape.fillGradient ? { fillGradient: shape.fillGradient } : {}),
          line: shape.line ?? null,
          lineWidth: Math.max(1, shape.lineWidth ?? 1),
          ...(shape.lineDash ? { lineDash: shape.lineDash } : {}),
          ...(shape.lineHead ? { lineHead: shape.lineHead } : {}),
          ...(shape.lineTail ? { lineTail: shape.lineTail } : {}),
          ...(shape.shadow ? { shadow: true } : {}),
          ...(shape.flipH ? { flipH: true } : {}),
          ...(shape.flipV ? { flipV: true } : {}),
          ...(shape.hyperlink ? { hyperlink: shape.hyperlink } : {}),
          rotation: Math.round((shape.rotation ?? 0) * 100) / 100,
          ...(shape.opacity !== undefined ? { opacity: shape.opacity } : {}),
          box: {
            x: seedFraction(shape.x),
            y: seedFraction(shape.y),
            w: seedFraction(shape.w),
            h: seedFraction(shape.h),
          },
        })
        continue
      }
      if (shape.kind === 'chart') {
        chartOrdinal += 1
        charts.push({
          id: `${slide.index}:chart:${chartOrdinal}`,
          slideIndex: slide.index,
          name: shape.name?.trim() || `图表 ${chartOrdinal}`,
          chartPath: shape.chartPath,
          data: {
            chartType: shape.data.chartType,
            title: shape.data.title,
            categories: [...shape.data.categories],
            series: shape.data.series.map((series) => ({
              name: series.name,
              values: [...series.values],
            })),
          },
        })
        continue
      }
      if (shape.kind !== 'table' || typeof shape.sourceIndex !== 'number') continue
      tableOrdinal += 1
      const cellTexts = shape.cellTexts ?? shape.rows
      const rowCount = cellTexts.length
      const colCount = cellTexts.reduce((max, row) => Math.max(max, row.length), 0)
      const tableId = `${slide.index}:${shape.sourceIndex}`
      const cells: PptxEditableTableCell[] = []
      cellTexts.forEach((row, rowIndex) => {
        row.forEach((text, colIndex) => {
          cells.push({
            id: `${tableId}:${rowIndex}:${colIndex}`,
            tableId,
            slideIndex: slide.index,
            sourceIndex: shape.sourceIndex as number,
            row: rowIndex,
            col: colIndex,
            rowCount,
            colCount,
            name: `第 ${rowIndex + 1} 行第 ${colIndex + 1} 列`,
            text,
            style: shape.cellStyles?.[rowIndex]?.[colIndex] ?? DEFAULT_PPTX_TABLE_CELL_STYLE,
          })
        })
      })
      const fallbackColumnWidth = Math.max(
        1,
        Math.round((shape.w * deck.cx) / Math.max(1, colCount)),
      )
      const fallbackRowHeight = Math.max(1, Math.round((shape.h * deck.cy) / Math.max(1, rowCount)))
      const columnWidths =
        shape.columnWidths?.length === colCount
          ? [...shape.columnWidths]
          : Array.from({ length: colCount }, () => fallbackColumnWidth)
      const rowHeights =
        shape.rowHeights?.length === rowCount
          ? [...shape.rowHeights]
          : Array.from({ length: rowCount }, () => fallbackRowHeight)
      tables.push({
        id: tableId,
        slideIndex: slide.index,
        sourceIndex: shape.sourceIndex,
        name: shape.name?.trim() || `表格 ${tableOrdinal}`,
        rowCount,
        colCount,
        columnWidths,
        rowHeights,
        merges: shape.merges ? shape.merges.map((merge) => ({ ...merge })) : [],
        cells,
        ...(shape.hyperlink ? { hyperlink: shape.hyperlink } : {}),
      })
    }
    const firstLine = blocks[0]?.text
      .split('\n')
      .find((line) => line.trim())
      ?.trim()
    return {
      index: slide.index,
      title: firstLine || `第 ${slide.index} 张`,
      blocks,
      tables,
      images,
      charts,
      shapes,
      notes: slide.notes,
      notesPath: slide.notesPath ?? null,
      notesText: slide.notesText ?? '',
      background: slide.backgroundOverride ?? null,
      effectiveBackground: slide.background,
      transition: slide.transition ?? null,
      hidden: slide.hidden === true,
      otherShapeCount: slide.shapes.filter(
        (shape) =>
          shape.kind !== 'text' &&
          shape.kind !== 'table' &&
          shape.kind !== 'image' &&
          shape.kind !== 'shape' &&
          shape.kind !== 'chart',
      ).length,
      ...(slide.layoutPath ? { layoutPath: slide.layoutPath } : {}),
      ...(slide.timeline ? { animations: slide.timeline.map((item) => ({ ...item })) } : {}),
      ...(slide.shapeGroups
        ? {
            groups: slide.shapeGroups.map((group, groupIndex) => ({
              groupIndex,
              name: group.name,
              childCount: group.childCount,
            })),
          }
        : {}),
    }
  })
  return {
    slides,
    cx: deck.cx,
    cy: deck.cy,
    ...(deck.slideSizeMissing ? { slideSizeMissing: true } : {}),
    ...(deck.slideSizeType ? { slideSizeType: deck.slideSizeType } : {}),
    ...(deck.presentationMissing ? { presentationMissing: true } : {}),
    ...(deck.layouts ? { layouts: deck.layouts } : {}),
  }
}

function escapeXmlText(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;')
}

function resolvePartPath(baseDir: string, target: string): string {
  const parts = baseDir.split('/').filter(Boolean)
  for (const segment of target.replace(/\\/g, '/').split('/')) {
    if (!segment || segment === '.') continue
    if (segment === '..') {
      parts.pop()
      continue
    }
    parts.push(segment)
  }
  return parts.join('/')
}

function blankParagraphsXml(text: string, sizePt: number, bold: boolean): string {
  const props = `lang="zh-CN" sz="${Math.round(sizePt * 100)}"${bold ? ' b="1"' : ''}`
  return text
    .split('\n')
    .map((line) => {
      if (!line) return `<a:p><a:endParaRPr ${props}/></a:p>`
      const preserve = /^\s|\s$/.test(line) ? ' xml:space="preserve"' : ''
      return `<a:p><a:r><a:rPr ${props}/><a:t${preserve}>${escapeXmlText(line)}</a:t></a:r></a:p>`
    })
    .join('')
}

function blankShapeXml(
  id: number,
  name: string,
  text: string,
  x: number,
  y: number,
  w: number,
  h: number,
  sizePt: number,
  bold: boolean,
): string {
  return `<p:sp><p:nvSpPr><p:cNvPr id="${id}" name="${escapeXmlText(name)}"/><p:cNvSpPr txBox="1"/><p:nvPr/></p:nvSpPr><p:spPr><a:xfrm><a:off x="${x}" y="${y}"/><a:ext cx="${w}" cy="${h}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom><a:noFill/><a:ln><a:noFill/></a:ln></p:spPr><p:txBody><a:bodyPr wrap="square"/><a:lstStyle/>${blankParagraphsXml(text, sizePt, bold)}</p:txBody></p:sp>`
}

function slideBackgroundXml(background: string | null | undefined): string {
  const hex = tableCellHex(background)
  if (!hex) return ''
  return `<p:bg><p:bgPr><a:solidFill><a:srgbClr val="${hex}"/></a:solidFill><a:effectLst/></p:bgPr></p:bg>`
}

function slideTransitionXml(transition?: PptxSlideTransition | null): string {
  if (!transition) return ''
  const effects: readonly PptxSlideTransitionEffect[] = ['fade', 'push', 'wipe', 'cut']
  if (!effects.includes(transition.effect)) return ''
  const speed: PptxSlideTransitionSpeed =
    transition.speed === 'slow' || transition.speed === 'fast' ? transition.speed : 'med'
  const dir = transition.effect === 'push' || transition.effect === 'wipe' ? ' dir="l"' : ''
  const advance =
    typeof transition.advanceMs === 'number' && transition.advanceMs > 0
      ? ` advTm="${Math.round(transition.advanceMs)}"`
      : ''
  return `<p:transition spd="${speed}"${advance}><p:${transition.effect}${dir}/></p:transition>`
}

function blankSlideXml(
  cx: number,
  cy: number,
  title: string,
  body: string,
  background?: string | null,
  transition?: PptxSlideTransition | null,
  hidden?: boolean,
): string {
  const marginX = Math.round(cx * 0.07)
  const width = Math.round(cx * 0.86)
  const titleY = Math.round(cy * 0.08)
  const titleH = Math.round(cy * 0.18)
  const bodyY = Math.round(cy * 0.32)
  const bodyH = Math.round(cy * 0.55)
  const shapes =
    title === '' && body === ''
      ? ''
      : blankShapeXml(2, '标题 1', title, marginX, titleY, width, titleH, 32, true) +
        blankShapeXml(3, '正文 1', body, marginX, bodyY, width, bodyH, 18, false)
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><p:sld${hidden ? ' show="0"' : ''} xmlns:a="${A_NS}" xmlns:r="${R_NS}" xmlns:p="${P_NS}"><p:cSld>${slideBackgroundXml(background)}<p:spTree><p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/><a:chOff x="0" y="0"/><a:chExt cx="0" cy="0"/></a:xfrm></p:grpSpPr>${shapes}</p:spTree></p:cSld><p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr>${slideTransitionXml(transition)}</p:sld>`
}

function nextTextBoxName(existing: ReadonlySet<string>): string {
  let ordinal = 1
  while (existing.has(`文本框 ${ordinal}`)) ordinal += 1
  return `文本框 ${ordinal}`
}

/**
 * 在已解析的幻灯片文档末尾追加新文本框：放在下方区域并自动上下排列，
 * 新形状 id 与名称避开已有形状，字体与段落样式复用统一的文本样式写入逻辑。
 */
function appendTextBoxes(
  doc: Document,
  boxes: readonly PptxNewTextBox[] | undefined,
  cx: number,
  cy: number,
  hyperlinkRids?: readonly (string | null)[],
): PptxPatchReason | null {
  if (!boxes || boxes.length === 0) return null
  const spTree = descendants(doc.documentElement, 'spTree')[0]
  if (!spTree) return 'slide-missing'
  let maxId = 1
  const names = new Set<string>()
  for (const cNvPr of descendants(doc.documentElement, 'cNvPr')) {
    const numeric = Number.parseInt(cNvPr.getAttribute('id') ?? '', 10)
    if (Number.isFinite(numeric)) maxId = Math.max(maxId, numeric)
    const name = cNvPr.getAttribute('name')
    if (name) names.add(name)
  }

  const marginX = Math.round(cx * 0.07)
  const width = Math.round(cx * 0.86)
  const top = Math.round(cy * 0.58)
  const bottom = Math.round(cy * 0.94)
  const gap = Math.round(cy * 0.03)
  const eachHeight = Math.max(
    Math.round(cy * 0.08),
    Math.floor((bottom - top - gap * (boxes.length - 1)) / boxes.length),
  )
  const extLst = directChildren(spTree, 'extLst')[0] ?? null

  for (let index = 0; index < boxes.length; index += 1) {
    const box = boxes[index]
    if (!box) continue
    const id = ++maxId
    const requestedName = box.name?.trim()
    const fallbackName = `文本框 ${id}`
    const name =
      requestedName && !names.has(requestedName)
        ? requestedName
        : names.has(fallbackName)
          ? nextTextBoxName(names)
          : fallbackName
    names.add(name)
    const override = normalizeTextBoxGeometry(box.box)
    const x = override ? Math.round(override.x * cx) : marginX
    const y = override ? Math.round(override.y * cy) : top + index * (eachHeight + gap)
    const boxWidth = override ? Math.max(1, Math.round(override.w * cx)) : width
    const boxHeight = override ? Math.max(1, Math.round(override.h * cy)) : eachHeight
    const raw = blankShapeXml(id, name, box.text, x, y, boxWidth, boxHeight, 18, false)
    const standalone = raw.replace('<p:sp>', `<p:sp xmlns:a="${A_NS}" xmlns:p="${P_NS}">`)
    const fragment = parseXml(standalone)
    if (!fragment?.documentElement) return 'xml-failed'
    const element = doc.importNode(fragment.documentElement, true)
    if (hyperlinkRids && !setShapeHyperlink(doc, element, hyperlinkRids[index] ?? null)) {
      return 'xml-failed'
    }
    const txBody = directChildren(element, 'txBody')[0]
    if (txBody && box.style) applyTextStyle(doc, txBody, box.style)
    if (extLst) spTree.insertBefore(element, extLst)
    else spTree.appendChild(element)
  }
  return null
}

const SHAPE_FILL_TAGS = new Set([
  'noFill',
  'solidFill',
  'gradFill',
  'blipFill',
  'pattFill',
  'grpFill',
])

function normalizeShapeColor(value: string | null | undefined): string | null {
  if (typeof value !== 'string') return null
  const raw = value.trim().replace(/^#/, '')
  return /^[0-9a-fA-F]{6}$/.test(raw) ? `#${raw.toUpperCase()}` : null
}

function normalizeShapeGradient(
  value: PptxShapeGradient | null | undefined,
): PptxShapeGradient | null {
  if (!value || typeof value !== 'object') return null
  const from = normalizeShapeColor(value.from)
  const to = normalizeShapeColor(value.to)
  if (!from || !to) return null
  const raw = Number(value.angle)
  const angle = Number.isFinite(raw) ? ((Math.round(raw) % 360) + 360) % 360 : 0
  return { from, to, angle }
}

function shapeColorXml(color: string): string {
  return color.replace(/^#/, '').toUpperCase()
}

function normalizeShapePresetValue(value: string | undefined): PptxShapePreset {
  switch (value) {
    case 'roundRect':
    case 'ellipse':
    case 'rightArrow':
    case 'leftArrow':
    case 'downArrow':
    case 'triangle':
    case 'diamond':
    case 'star5':
    case 'line':
      return value
    default:
      return 'rect'
  }
}

function setShapeFill(
  doc: Document,
  spPr: Element,
  fill: string | null,
  gradient?: PptxShapeGradient | null,
): void {
  for (const child of Array.from(spPr.children)) {
    if (SHAPE_FILL_TAGS.has(child.localName)) spPr.removeChild(child)
  }
  const normalizedGradient = normalizeShapeGradient(gradient)
  let node: Element
  if (normalizedGradient) {
    node = doc.createElementNS(A_NS, 'a:gradFill')
    node.setAttribute('rotWithShape', '1')
    const gsLst = doc.createElementNS(A_NS, 'a:gsLst')
    for (const [position, color] of [
      ['0', normalizedGradient.from],
      ['100000', normalizedGradient.to],
    ] as const) {
      const gs = doc.createElementNS(A_NS, 'a:gs')
      gs.setAttribute('pos', position)
      const srgb = doc.createElementNS(A_NS, 'a:srgbClr')
      srgb.setAttribute('val', shapeColorXml(color))
      gs.appendChild(srgb)
      gsLst.appendChild(gs)
    }
    node.appendChild(gsLst)
    const lin = doc.createElementNS(A_NS, 'a:lin')
    lin.setAttribute('ang', String(normalizedGradient.angle * 60000))
    lin.setAttribute('scaled', '1')
    node.appendChild(lin)
  } else {
    node = doc.createElementNS(A_NS, fill ? 'a:solidFill' : 'a:noFill')
    if (fill) {
      const srgb = doc.createElementNS(A_NS, 'a:srgbClr')
      srgb.setAttribute('val', shapeColorXml(fill))
      node.appendChild(srgb)
    }
  }
  const anchor =
    directChildren(spPr, 'prstGeom')[0] ??
    directChildren(spPr, 'custGeom')[0] ??
    directChildren(spPr, 'xfrm')[0]
  if (anchor) spPr.insertBefore(node, anchor.nextSibling)
  else spPr.insertBefore(node, spPr.firstChild)
}

function currentShapeLineColor(spPr: Element): string | null {
  const ln = directChildren(spPr, 'ln')[0]
  const solid = ln ? directChildren(ln, 'solidFill')[0] : undefined
  const srgb = solid ? directChildren(solid, 'srgbClr')[0] : undefined
  const val = srgb?.getAttribute('val')
  if (!val || !/^[0-9a-fA-F]{6}$/.test(val)) return null
  return `#${val.toUpperCase()}`
}

function currentShapeLineWidth(spPr: Element): number {
  const ln = directChildren(spPr, 'ln')[0]
  const w = Number(ln?.getAttribute('w') ?? '')
  return Number.isFinite(w) && w > 0 ? Math.max(1, Math.round(w / 12700)) : 1
}

function normalizeShapeLineDash(value: PptxShapeLineDash | null | undefined): PptxShapeLineDash {
  return value === 'dash' || value === 'dot' || value === 'dashDot' ? value : 'solid'
}

function normalizeShapeLineEnd(value: PptxLineEnd | null | undefined): PptxLineEnd | null {
  return value === 'arrow' || value === 'triangle' || value === 'dot' ? value : null
}

function lineEndXmlType(value: PptxLineEnd): string {
  return value === 'dot' ? 'oval' : value
}

function currentShapeLineDash(spPr: Element): PptxShapeLineDash {
  const ln = directChildren(spPr, 'ln')[0]
  const value = ln ? directChildren(ln, 'prstDash')[0]?.getAttribute('val') : undefined
  if (value === 'dash' || value === 'lgDash' || value === 'sysDash') return 'dash'
  if (value === 'dot' || value === 'sysDot') return 'dot'
  if (value === 'dashDot' || value === 'lgDashDot' || value === 'sysDashDot') return 'dashDot'
  return 'solid'
}

function setShapeLine(
  doc: Document,
  spPr: Element,
  line: string | null,
  lineWidth: number,
  lineDash: PptxShapeLineDash = 'solid',
  lineHead?: PptxLineEnd | null,
  lineTail?: PptxLineEnd | null,
): void {
  let ln = directChildren(spPr, 'ln')[0]
  if (!ln) {
    ln = doc.createElementNS(A_NS, 'a:ln')
    const before = Array.from(spPr.children).find((el) =>
      ['effectLst', 'effectDag', 'scene3d', 'sp3d', 'extLst'].includes(el.localName),
    )
    if (before) spPr.insertBefore(ln, before)
    else spPr.appendChild(ln)
  }
  ln.setAttribute('w', String(Math.round(Math.max(1, Math.min(20, lineWidth)) * 12700)))
  for (const child of Array.from(ln.children)) {
    if (SHAPE_FILL_TAGS.has(child.localName) || child.localName === 'prstDash') {
      ln.removeChild(child)
    }
  }
  const fillNode = doc.createElementNS(A_NS, line ? 'a:solidFill' : 'a:noFill')
  if (line) {
    const srgb = doc.createElementNS(A_NS, 'a:srgbClr')
    srgb.setAttribute('val', shapeColorXml(line))
    fillNode.appendChild(srgb)
  }
  ln.insertBefore(fillNode, ln.firstChild)
  const dashStyle = normalizeShapeLineDash(lineDash)
  if (dashStyle !== 'solid') {
    const dashNode = doc.createElementNS(A_NS, 'a:prstDash')
    dashNode.setAttribute('val', dashStyle)
    ln.insertBefore(dashNode, fillNode.nextSibling)
  }
  const setEnd = (tag: 'headEnd' | 'tailEnd', value: PptxLineEnd | null | undefined) => {
    for (const child of Array.from(ln.children)) {
      if (child.localName === tag) ln.removeChild(child)
    }
    const normalized = normalizeShapeLineEnd(value)
    if (!normalized) return
    const node = doc.createElementNS(A_NS, `a:${tag}`)
    node.setAttribute('type', lineEndXmlType(normalized))
    ln.appendChild(node)
  }
  if (lineHead !== undefined) setEnd('headEnd', lineHead)
  if (lineTail !== undefined) setEnd('tailEnd', lineTail)
}

function setShapeShadow(doc: Document, spPr: Element, shadow: boolean | null): void {
  const existing = directChildren(spPr, 'effectLst')[0]
  if (!shadow) {
    if (!existing) return
    for (const child of Array.from(existing.children)) {
      if (child.localName === 'outerShdw') existing.removeChild(child)
    }
    if (!existing.children.length) spPr.removeChild(existing)
    return
  }
  let effectLst = existing
  if (!effectLst) {
    effectLst = doc.createElementNS(A_NS, 'a:effectLst')
    const before = Array.from(spPr.children).find((el) =>
      ['scene3d', 'sp3d', 'extLst'].includes(el.localName),
    )
    if (before) spPr.insertBefore(effectLst, before)
    else spPr.appendChild(effectLst)
  }
  if (directChildren(effectLst, 'outerShdw')[0]) return
  const shadowNode = doc.createElementNS(A_NS, 'a:outerShdw')
  shadowNode.setAttribute('blurRad', '50800')
  shadowNode.setAttribute('dist', '25400')
  shadowNode.setAttribute('dir', '5400000')
  shadowNode.setAttribute('algn', 'ctr')
  shadowNode.setAttribute('rotWithShape', '0')
  const color = doc.createElementNS(A_NS, 'a:srgbClr')
  color.setAttribute('val', '000000')
  const alpha = doc.createElementNS(A_NS, 'a:alpha')
  alpha.setAttribute('val', '35000')
  color.appendChild(alpha)
  shadowNode.appendChild(color)
  effectLst.appendChild(shadowNode)
}

function setShapeOpacity(doc: Document, spPr: Element, opacity: number | null): void {
  const ln = directChildren(spPr, 'ln')[0]
  const solids = [
    directChildren(spPr, 'solidFill')[0],
    ln ? directChildren(ln, 'solidFill')[0] : undefined,
  ]
  const level =
    opacity === null || opacity === undefined
      ? null
      : Math.max(0, Math.min(100, Math.round(opacity)))
  for (const solid of solids) {
    if (!solid) continue
    for (const child of Array.from(solid.children)) {
      if (child.localName === 'alpha') solid.removeChild(child)
    }
    if (level === null || level >= 100) continue
    const alpha = doc.createElementNS(A_NS, 'a:alpha')
    alpha.setAttribute('val', String(level * 1000))
    solid.appendChild(alpha)
  }
}

function setShapeTransform(
  doc: Document,
  spPr: Element,
  box: PptxTextBoxGeometry | undefined,
  rotation: number | undefined,
  flipH: boolean | null | undefined,
  flipV: boolean | null | undefined,
  cx: number,
  cy: number,
): PptxPatchReason | null {
  if (!box && rotation === undefined && flipH === undefined && flipV === undefined) {
    return null
  }
  let xfrm = directChildren(spPr, 'xfrm')[0]
  if (!xfrm) {
    xfrm = doc.createElementNS(A_NS, 'a:xfrm')
    spPr.insertBefore(xfrm, spPr.firstChild)
  }
  if (box) {
    const normalized = normalizeTextBoxGeometry(box)
    if (!normalized) return 'xml-failed'
    let off = directChildren(xfrm, 'off')[0]
    if (!off) {
      off = doc.createElementNS(A_NS, 'a:off')
      xfrm.insertBefore(off, xfrm.firstChild)
    }
    let ext = directChildren(xfrm, 'ext')[0]
    if (!ext) {
      ext = doc.createElementNS(A_NS, 'a:ext')
      xfrm.insertBefore(ext, off.nextSibling)
    }
    off.setAttribute('x', String(Math.round(normalized.x * cx)))
    off.setAttribute('y', String(Math.round(normalized.y * cy)))
    ext.setAttribute('cx', String(Math.max(1, Math.round(normalized.w * cx))))
    ext.setAttribute('cy', String(Math.max(1, Math.round(normalized.h * cy))))
  }
  if (rotation !== undefined) {
    if (!Number.isFinite(rotation)) return 'xml-failed'
    const rounded = Math.round(Math.max(-360, Math.min(360, rotation)) * 60000)
    if (rounded === 0) xfrm.removeAttribute('rot')
    else xfrm.setAttribute('rot', String(rounded))
  }
  if (flipH !== undefined) {
    if (flipH) xfrm.setAttribute('flipH', '1')
    else xfrm.removeAttribute('flipH')
  }
  if (flipV !== undefined) {
    if (flipV) xfrm.setAttribute('flipV', '1')
    else xfrm.removeAttribute('flipV')
  }
  return null
}

function setShapePreset(doc: Document, spPr: Element, preset: PptxShapePreset): void {
  let geom = directChildren(spPr, 'prstGeom')[0]
  if (!geom) {
    geom = doc.createElementNS(A_NS, 'a:prstGeom')
    const avLst = doc.createElementNS(A_NS, 'a:avLst')
    geom.appendChild(avLst)
    const xfrm = directChildren(spPr, 'xfrm')[0]
    if (xfrm) spPr.insertBefore(geom, xfrm.nextSibling)
    else spPr.insertBefore(geom, spPr.firstChild)
  }
  geom.setAttribute('prst', preset)
}

function setShapeHyperlink(doc: Document, sp: Element, rid: string | null): boolean {
  const cNvPr = descendants(sp, 'cNvPr')[0]
  if (!cNvPr) return false
  for (const existing of directChildren(cNvPr, 'hlinkClick')) {
    cNvPr.removeChild(existing)
  }
  if (!rid) return true
  const hlink = doc.createElementNS(A_NS, 'a:hlinkClick')
  hlink.setAttributeNS(R_NS, 'r:id', rid)
  const extLst = directChildren(cNvPr, 'extLst')[0]
  if (extLst) cNvPr.insertBefore(hlink, extLst)
  else cNvPr.appendChild(hlink)
  return true
}

function allocateNewHyperlinks(
  items: readonly { readonly hyperlink?: string }[] | undefined,
  rels: string | undefined,
): { rids?: (string | null)[]; rels?: string; error?: PptxPatchReason } {
  if (!items?.some((item) => item.hyperlink !== undefined)) return {}
  const rids: (string | null)[] = []
  let current = rels
  for (const item of items) {
    if (item.hyperlink === undefined) {
      rids.push(null)
      continue
    }
    const normalized = normalizePptxHyperlink(item.hyperlink)
    if (normalized === undefined) return { error: 'hyperlink-invalid' }
    if (normalized === null) {
      rids.push(null)
      continue
    }
    const added = addHyperlinkRelationship(current, normalized)
    if (!added) return { error: 'xml-failed' }
    current = added.rels
    rids.push(added.rid)
  }
  return { rids, rels: current }
}

function applyBasicShapeEdits(
  doc: Document,
  spElements: readonly Element[],
  edits: readonly PptxSlideShapeEdit[] | undefined,
  cx: number,
  cy: number,
  hyperlinkRids?: ReadonlyMap<number, string | null>,
): PptxPatchReason | null {
  if (!edits || edits.length === 0) return null
  for (const edit of edits) {
    const sp = spElements[edit.sourceIndex]
    if (!sp) return 'slide-missing'
    if (
      edit.hyperlink !== undefined &&
      !setShapeHyperlink(doc, sp, hyperlinkRids?.get(edit.sourceIndex) ?? null)
    ) {
      return 'xml-failed'
    }
    let spPr = directChildren(sp, 'spPr')[0]
    if (!spPr) {
      spPr = doc.createElementNS(P_NS, 'p:spPr')
      const nvSpPr = directChildren(sp, 'nvSpPr')[0]
      if (nvSpPr?.nextSibling) sp.insertBefore(spPr, nvSpPr.nextSibling)
      else sp.appendChild(spPr)
    }
    if (edit.preset !== undefined) setShapePreset(doc, spPr, normalizeShapePresetValue(edit.preset))
    if (edit.fill !== undefined || edit.fillGradient !== undefined) {
      const gradient = normalizeShapeGradient(edit.fillGradient)
      setShapeFill(doc, spPr, gradient ? null : normalizeShapeColor(edit.fill), gradient)
    }
    if (
      edit.line !== undefined ||
      edit.lineWidth !== undefined ||
      edit.lineDash !== undefined ||
      edit.lineHead !== undefined ||
      edit.lineTail !== undefined
    ) {
      const lineColor =
        edit.line !== undefined ? normalizeShapeColor(edit.line) : currentShapeLineColor(spPr)
      const lineWidth = edit.lineWidth ?? currentShapeLineWidth(spPr)
      const lineDash =
        edit.lineDash === undefined
          ? currentShapeLineDash(spPr)
          : normalizeShapeLineDash(edit.lineDash)
      setShapeLine(doc, spPr, lineColor, lineWidth, lineDash, edit.lineHead, edit.lineTail)
    }
    if (edit.opacity !== undefined) setShapeOpacity(doc, spPr, edit.opacity)
    if (edit.shadow !== undefined) setShapeShadow(doc, spPr, edit.shadow)
    const transformError = setShapeTransform(
      doc,
      spPr,
      edit.box,
      edit.rotation,
      edit.flipH,
      edit.flipV,
      cx,
      cy,
    )
    if (transformError) return transformError
  }
  return null
}

type PptxLegacyLayerMove = Extract<PptxSlideLayerMove, { to: PptxShapeLayerMove }>

function moveElementLayer(
  doc: Document,
  elements: readonly Element[],
  moves: readonly PptxLegacyLayerMove[],
): PptxPatchReason | null {
  const spTree = descendants(doc.documentElement, 'spTree')[0]
  if (!spTree) return 'slide-missing'
  for (const move of moves) {
    const element = elements[move.sourceIndex]
    if (!element) return 'slide-missing'
    if (move.to === 'front') {
      const extLst = directChildren(spTree, 'extLst')[0]
      if (extLst) spTree.insertBefore(element, extLst)
      else spTree.appendChild(element)
    } else {
      const firstShape = Array.from(spTree.children).find(
        (el) =>
          el.localName !== 'nvGrpSpPr' && el.localName !== 'grpSpPr' && el.localName !== 'extLst',
      )
      if (firstShape && firstShape !== element) spTree.insertBefore(element, firstShape)
    }
  }
  return null
}

function applyShapeLayerMoves(
  doc: Document,
  spElements: readonly Element[],
  moves: readonly PptxSlideLayerMove[] | undefined,
): PptxPatchReason | null {
  if (!moves || moves.length === 0) return null
  for (const move of moves) {
    const sp = spElements[move.sourceIndex]
    if ('to' in move) {
      if (!sp || directChildren(sp, 'txBody')[0]) return 'slide-missing'
    } else if (!sp) {
      return 'shape-missing'
    }
  }
  for (const move of moves) {
    const error =
      'to' in move
        ? moveElementLayer(doc, spElements, [move])
        : applyShapeLayerDeltaMove(spElements, move)
    if (error) return error
  }
  return null
}

function appendBasicShapes(
  doc: Document,
  shapes: readonly PptxNewShape[] | undefined,
  cx: number,
  cy: number,
  hyperlinkRids?: readonly (string | null)[],
): PptxPatchReason | null {
  if (!shapes || shapes.length === 0) return null
  const spTree = descendants(doc.documentElement, 'spTree')[0]
  if (!spTree) return 'slide-missing'
  let maxId = 1
  const names = new Set<string>()
  for (const cNvPr of descendants(doc.documentElement, 'cNvPr')) {
    const numeric = Number.parseInt(cNvPr.getAttribute('id') ?? '', 10)
    if (Number.isFinite(numeric)) maxId = Math.max(maxId, numeric)
    const name = cNvPr.getAttribute('name')
    if (name) names.add(name)
  }
  const extLst = directChildren(spTree, 'extLst')[0] ?? null
  for (let index = 0; index < shapes.length; index += 1) {
    const shape = shapes[index]
    if (!shape) continue
    const id = ++maxId
    let ordinal = 1
    while (names.has(`形状 ${ordinal}`)) ordinal += 1
    const requestedName = shape.name?.trim()
    const name = requestedName && !names.has(requestedName) ? requestedName : `形状 ${ordinal}`
    names.add(name)
    const override = normalizeTextBoxGeometry(shape.box)
    const x = override ? Math.round(override.x * cx) : Math.round(cx * (0.32 + index * 0.03))
    const y = override ? Math.round(override.y * cy) : Math.round(cy * (0.3 + index * 0.05))
    const width = override ? Math.max(1, Math.round(override.w * cx)) : Math.round(cx * 0.28)
    const height = override ? Math.max(1, Math.round(override.h * cy)) : Math.round(cy * 0.18)
    const preset = normalizeShapePresetValue(shape.preset)
    const fill =
      preset === 'line'
        ? null
        : shape.fill === undefined
          ? '#E5E7EB'
          : normalizeShapeColor(shape.fill)
    const fillGradient = preset === 'line' ? null : normalizeShapeGradient(shape.fillGradient)
    const line = shape.line === undefined ? '#4B5563' : normalizeShapeColor(shape.line)
    const lineWidth = Math.max(1, Math.min(20, shape.lineWidth ?? 1))
    const rotation = Number.isFinite(shape.rotation ?? 0)
      ? Math.max(-360, Math.min(360, shape.rotation ?? 0))
      : 0
    const rotAttr = rotation ? ` rot="${Math.round(rotation * 60000)}"` : ''
    const flipAttr = `${shape.flipH ? ' flipH="1"' : ''}${shape.flipV ? ' flipV="1"' : ''}`
    const opacity =
      shape.opacity === undefined || shape.opacity === null
        ? null
        : Math.max(0, Math.min(100, Math.round(shape.opacity)))
    const alphaXml = opacity !== null && opacity < 100 ? `<a:alpha val="${opacity * 1000}"/>` : ''
    const gradientXml = fillGradient
      ? `<a:gradFill rotWithShape="1"><a:gsLst><a:gs pos="0"><a:srgbClr val="${shapeColorXml(fillGradient.from)}"/></a:gs><a:gs pos="100000"><a:srgbClr val="${shapeColorXml(fillGradient.to)}"/></a:gs></a:gsLst><a:lin ang="${fillGradient.angle * 60000}" scaled="1"/></a:gradFill>`
      : ''
    const fillXml = gradientXml
      ? gradientXml
      : fill
        ? `<a:solidFill><a:srgbClr val="${shapeColorXml(fill)}">${alphaXml}</a:srgbClr></a:solidFill>`
        : '<a:noFill/>'
    const dashStyle = normalizeShapeLineDash(shape.lineDash)
    const dashXml = dashStyle === 'solid' ? '' : `<a:prstDash val="${dashStyle}"/>`
    const headEnd = normalizeShapeLineEnd(shape.lineHead)
    const tailEnd = normalizeShapeLineEnd(shape.lineTail)
    const headXml = headEnd ? `<a:headEnd type="${lineEndXmlType(headEnd)}"/>` : ''
    const tailXml = tailEnd ? `<a:tailEnd type="${lineEndXmlType(tailEnd)}"/>` : ''
    const lineXml = line
      ? `<a:ln w="${Math.round(lineWidth * 12700)}"><a:solidFill><a:srgbClr val="${shapeColorXml(line)}">${alphaXml}</a:srgbClr></a:solidFill>${dashXml}${headXml}${tailXml}</a:ln>`
      : '<a:ln><a:noFill/></a:ln>'
    const shadowXml = shape.shadow
      ? '<a:effectLst><a:outerShdw blurRad="50800" dist="25400" dir="5400000" algn="ctr" rotWithShape="0"><a:srgbClr val="000000"><a:alpha val="35000"/></a:srgbClr></a:outerShdw></a:effectLst>'
      : ''
    const hyperlinkRid = hyperlinkRids?.[index] ?? null
    const hyperlinkXml = hyperlinkRid ? `<a:hlinkClick r:id="${escapeXmlText(hyperlinkRid)}"/>` : ''
    const raw = `<p:sp><p:nvSpPr><p:cNvPr id="${id}" name="${escapeXmlText(name)}">${hyperlinkXml}</p:cNvPr><p:cNvSpPr/><p:nvPr/></p:nvSpPr><p:spPr><a:xfrm${rotAttr}${flipAttr}><a:off x="${x}" y="${y}"/><a:ext cx="${width}" cy="${height}"/></a:xfrm><a:prstGeom prst="${preset}"><a:avLst/></a:prstGeom>${fillXml}${lineXml}${shadowXml}</p:spPr></p:sp>`
    const standalone = raw.replace(
      '<p:sp>',
      `<p:sp xmlns:a="${A_NS}" xmlns:p="${P_NS}" xmlns:r="${R_NS}">`,
    )
    const fragment = parseXml(standalone)
    if (!fragment?.documentElement) return 'xml-failed'
    const element = doc.importNode(fragment.documentElement, true)
    if (extLst) spTree.insertBefore(element, extLst)
    else spTree.appendChild(element)
  }
  return null
}

function normalizeNewTableDims(
  values: readonly number[] | undefined,
  count: number,
  total: number,
): number[] {
  const safe = Math.max(1, Math.round(total / Math.max(1, count)))
  if (
    values &&
    values.length === count &&
    values.every((value) => Number.isFinite(value) && value > 0)
  ) {
    return values.map((value) => Math.max(1, Math.round(value)))
  }
  return Array.from({ length: count }, () => safe)
}

function tableCellBorderXml(
  tag: string,
  widthPt: number | null | undefined,
  color: string | null | undefined,
): string {
  if (widthPt === null || widthPt === undefined) return ''
  const width = Math.max(0, Math.round(widthPt * 12700))
  if (width === 0) return `<a:${tag} w="0"><a:noFill/></a:${tag}>`
  const hex = tableCellHex(color) ?? '000000'
  return `<a:${tag} w="${width}"><a:solidFill><a:srgbClr val="${hex}"/></a:solidFill></a:${tag}>`
}

function newTableCellXml(
  text: string,
  style: PptxTableCellStyle,
  merge: { readonly rowSpan: number; readonly colSpan: number; readonly covered: boolean },
): string {
  const color = tableCellHex(style.color) ?? '111827'
  const align =
    style.align === 'center'
      ? 'ctr'
      : style.align === 'right'
        ? 'r'
        : style.align === 'justify'
          ? 'just'
          : 'l'
  const size = Math.max(100, Math.round(style.fontSizePt * 100))
  const attrs = [
    `lang="zh-CN"`,
    `sz="${size}"`,
    style.bold ? `b="1"` : '',
    style.italic ? `i="1"` : '',
    style.underline ? `u="sng"` : '',
    style.strike ? `strike="sngStrike"` : '',
    typeof style.letterSpacingPt === 'number' && style.letterSpacingPt !== 0
      ? `spc="${Math.round(Math.max(-100, Math.min(100, style.letterSpacingPt)) * 100)}"`
      : '',
    `dirty="0"`,
  ]
    .filter(Boolean)
    .join(' ')
  const cellFontFamily =
    typeof style.fontFamily === 'string'
      ? style.fontFamily
          .replace(/["\r\n]/g, '')
          .trim()
          .slice(0, 80)
      : ''
  const fontXml = cellFontFamily
    ? `<a:latin typeface="${cellFontFamily}"/><a:ea typeface="${cellFontFamily}"/>`
    : ''
  const cellHl = tableCellHex(style.highlight)
  const highlightXml = cellHl ? `<a:highlight><a:srgbClr val="${cellHl}"/></a:highlight>` : ''
  const rPr = `<a:rPr ${attrs}><a:solidFill><a:srgbClr val="${color}"/></a:solidFill>${highlightXml}${fontXml}</a:rPr>`
  const txBody = merge.covered
    ? `<a:txBody><a:bodyPr/><a:lstStyle/><a:p><a:endParaRPr ${attrs}/></a:p></a:txBody>`
    : `<a:txBody><a:bodyPr/><a:lstStyle/><a:p><a:pPr algn="${align}"/><a:r>${rPr}<a:t>${escapeXmlText(text)}</a:t></a:r></a:p></a:txBody>`
  const borders = merge.covered
    ? ''
    : tableCellBorderXml('lnL', style.borderWidthPt, style.borderColor) +
      tableCellBorderXml('lnR', style.borderWidthPt, style.borderColor) +
      tableCellBorderXml('lnT', style.borderWidthPt, style.borderColor) +
      tableCellBorderXml('lnB', style.borderWidthPt, style.borderColor)
  const fill = tableCellHex(style.fill)
  const fillXml = fill ? `<a:solidFill><a:srgbClr val="${fill}"/></a:solidFill>` : ''
  const mergeAttrs = merge.covered
    ? ' hMerge="1" vMerge="1"'
    : `${merge.colSpan > 1 ? ` gridSpan="${merge.colSpan}"` : ''}${merge.rowSpan > 1 ? ` rowSpan="${merge.rowSpan}"` : ''}`
  return `<a:tc${mergeAttrs}>${txBody}<a:tcPr anchor="ctr">${borders}${fillXml}</a:tcPr></a:tc>`
}

function buildNewTableElement(
  doc: Document,
  id: number,
  name: string,
  table: PptxNewTable,
  x: number,
  y: number,
  cx: number,
  cy: number,
): Element | null {
  const rowCount = Math.max(1, Math.min(60, Math.round(table.rowCount)))
  const colCount = Math.max(1, Math.min(30, Math.round(table.colCount)))
  const widths = normalizeNewTableDims(table.columnWidths, colCount, cx * 0.76)
  const heights = normalizeNewTableDims(table.rowHeights, rowCount, cy * 0.42)
  const covered = new Map<string, { rowSpan: number; colSpan: number; covered: boolean }>()
  for (let r = 0; r < rowCount; r += 1) {
    for (let c = 0; c < colCount; c += 1) {
      covered.set(`${r}:${c}`, { rowSpan: 1, colSpan: 1, covered: false })
    }
  }
  for (const merge of table.merges ?? []) {
    if (
      !Number.isFinite(merge.row) ||
      !Number.isFinite(merge.col) ||
      merge.rowSpan < 1 ||
      merge.colSpan < 1 ||
      merge.row < 0 ||
      merge.col < 0 ||
      merge.row + merge.rowSpan > rowCount ||
      merge.col + merge.colSpan > colCount
    )
      continue
    for (let r = merge.row; r < merge.row + merge.rowSpan; r += 1) {
      for (let c = merge.col; c < merge.col + merge.colSpan; c += 1) {
        covered.set(
          `${r}:${c}`,
          r === merge.row && c === merge.col
            ? { rowSpan: merge.rowSpan, colSpan: merge.colSpan, covered: false }
            : { rowSpan: 1, colSpan: 1, covered: true },
        )
      }
    }
  }
  const cellByPos = new Map<string, PptxNewTableCell>()
  for (const cell of table.cells) cellByPos.set(`${cell.row}:${cell.col}`, cell)
  const grid = widths.map((width) => `<a:gridCol w="${width}"/>`).join('')
  const rows = heights
    .map((height, r) => {
      const cells = widths
        .map((_, c) => {
          const source = cellByPos.get(`${r}:${c}`)
          return newTableCellXml(
            source?.text ?? '',
            source?.style ?? DEFAULT_PPTX_TABLE_CELL_STYLE,
            covered.get(`${r}:${c}`) ?? { rowSpan: 1, colSpan: 1, covered: false },
          )
        })
        .join('')
      return `<a:tr h="${height}">${cells}</a:tr>`
    })
    .join('')
  const totalWidth = widths.reduce((sum, value) => sum + value, 0)
  const totalHeight = heights.reduce((sum, value) => sum + value, 0)
  const raw = `<p:graphicFrame><p:nvGraphicFramePr><p:cNvPr id="${id}" name="${escapeXmlText(name)}"/><p:cNvGraphicFramePr><a:graphicFrameLocks noGrp="1"/></p:cNvGraphicFramePr><p:nvPr/></p:nvGraphicFramePr><p:xfrm><a:off x="${x}" y="${y}"/><a:ext cx="${totalWidth}" cy="${totalHeight}"/></p:xfrm><a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/table"><a:tbl><a:tblPr firstRow="1"/><a:tblGrid>${grid}</a:tblGrid>${rows}</a:tbl></a:graphicData></a:graphic></p:graphicFrame>`
  const standalone = raw.replace(
    '<p:graphicFrame>',
    `<p:graphicFrame xmlns:a="${A_NS}" xmlns:p="${P_NS}">`,
  )
  const fragment = parseXml(standalone)
  if (!fragment?.documentElement) return null
  return doc.importNode(fragment.documentElement, true)
}

function appendNewTables(
  doc: Document,
  tables: readonly PptxNewTable[] | undefined,
  cx: number,
  cy: number,
  hyperlinkRids?: readonly (string | null)[],
): PptxPatchReason | null {
  if (!tables || tables.length === 0) return null
  const spTree = descendants(doc.documentElement, 'spTree')[0]
  if (!spTree) return 'slide-missing'
  let maxId = 1
  const names = new Set<string>()
  for (const cNvPr of descendants(doc.documentElement, 'cNvPr')) {
    const numeric = Number.parseInt(cNvPr.getAttribute('id') ?? '', 10)
    if (Number.isFinite(numeric)) maxId = Math.max(maxId, numeric)
    const name = cNvPr.getAttribute('name')
    if (name) names.add(name)
  }
  const extLst = directChildren(spTree, 'extLst')[0] ?? null
  for (let index = 0; index < tables.length; index += 1) {
    const table = tables[index]
    if (!table) continue
    const id = ++maxId
    let ordinal = 1
    while (names.has(`表格 ${ordinal}`)) ordinal += 1
    const requestedName = table.name?.trim()
    const name = requestedName && !names.has(requestedName) ? requestedName : `表格 ${ordinal}`
    names.add(name)
    const x = Math.round(cx * 0.12)
    const y = Math.round(cy * (0.3 + index * 0.05))
    const element = buildNewTableElement(doc, id, name, table, x, y, cx, cy)
    if (!element) return 'xml-failed'
    if (hyperlinkRids && !setShapeHyperlink(doc, element, hyperlinkRids[index] ?? null)) {
      return 'xml-failed'
    }
    if (extLst) spTree.insertBefore(element, extLst)
    else spTree.appendChild(element)
  }
  return null
}

function buildBlankSlideXml(
  cx: number,
  cy: number,
  title: string,
  body: string,
  titleStyle?: PptxTextStyle,
  bodyStyle?: PptxTextStyle,
  extraTextBoxes?: readonly PptxNewTextBox[],
  extraShapes?: readonly PptxNewShape[],
  addedTables?: readonly PptxNewTable[],
  background?: string | null,
  transition?: PptxSlideTransition | null,
  hidden?: boolean,
  extraShapeHyperlinkRids?: readonly (string | null)[],
  extraTextBoxHyperlinkRids?: readonly (string | null)[],
  addedTableHyperlinkRids?: readonly (string | null)[],
): string | null {
  const xml = blankSlideXml(cx, cy, title, body, background, transition, hidden)
  if (
    !titleStyle &&
    !bodyStyle &&
    (!extraTextBoxes || extraTextBoxes.length === 0) &&
    (!extraShapes || extraShapes.length === 0) &&
    (!addedTables || addedTables.length === 0)
  )
    return xml
  const doc = parseXml(xml)
  if (!doc) return null
  const spElements = descendants(doc.documentElement, 'sp')
  const applyOn = (index: number, style?: PptxTextStyle) => {
    if (!style) return
    const sp = spElements[index]
    if (!sp) return
    const txBody = directChildren(sp, 'txBody')[0]
    if (txBody) applyTextStyle(doc, txBody, style)
  }
  applyOn(0, titleStyle)
  applyOn(1, bodyStyle)
  const appendError = appendTextBoxes(doc, extraTextBoxes, cx, cy, extraTextBoxHyperlinkRids)
  if (appendError) return null
  const shapesError = appendBasicShapes(doc, extraShapes, cx, cy, extraShapeHyperlinkRids)
  if (shapesError) return null
  const tablesError = appendNewTables(doc, addedTables, cx, cy, addedTableHyperlinkRids)
  if (tablesError) return null
  return serializeXml(doc, xml)
}

type PptxExistingSlidePlan = Extract<PptxDeckSlide, { kind: 'keep' | 'copy' }>

function blankTableCellClone(tc: Element, doc: Document): void {
  for (const attr of ['gridSpan', 'rowSpan', 'hMerge', 'vMerge']) tc.removeAttribute(attr)
  const txBody = directChildren(tc, 'txBody')[0]
  if (!txBody) return
  const paragraphs = directChildren(txBody, 'p')
  const template = paragraphs[0]?.cloneNode(true) as Element | undefined
  for (const paragraph of paragraphs) txBody.removeChild(paragraph)
  const blank = template ?? doc.createElementNS(A_NS, 'a:p')
  for (const child of Array.from(blank.children)) {
    if (child.localName === 'r' || child.localName === 'fld' || child.localName === 'br') {
      blank.removeChild(child)
    }
  }
  txBody.appendChild(blank)
}

function adjustTableFrameExt(frame: Element, axis: 'cx' | 'cy', delta: number): void {
  if (!Number.isFinite(delta) || delta === 0) return
  const xfrm = directChildren(frame, 'xfrm')[0]
  const ext = xfrm ? directChildren(xfrm, 'ext')[0] : undefined
  if (!ext) return
  const current = Number(ext.getAttribute(axis)) || 0
  ext.setAttribute(axis, String(Math.max(0, Math.round(current + delta))))
}

function tableCellHex(value: string | null | undefined): string | null {
  return typeof value === 'string' && /^#[0-9a-fA-F]{6}$/.test(value)
    ? value.slice(1).toUpperCase()
    : null
}

const TABLE_CELL_FILL_ANCHOR_NAMES = new Set([
  'lnL',
  'lnR',
  'lnT',
  'lnB',
  'lnTlToBr',
  'lnBlToTr',
  'cell3D',
])

function tableCellFillAnchor(tcPr: Element): Element | null {
  for (const child of Array.from(tcPr.children)) {
    if (!TABLE_CELL_FILL_ANCHOR_NAMES.has(child.localName)) return child
  }
  return null
}

function setTableCellFill(doc: Document, tc: Element, fill: string | null): void {
  let tcPr = directChildren(tc, 'tcPr')[0]
  if (!tcPr) {
    tcPr = doc.createElementNS(A_NS, 'a:tcPr')
    tc.appendChild(tcPr)
  }
  for (const child of Array.from(tcPr.children)) {
    if (child.localName === 'solidFill' || child.localName === 'noFill') {
      tcPr.removeChild(child)
    }
  }
  const anchor = tableCellFillAnchor(tcPr)
  const hex = tableCellHex(fill)
  if (hex) {
    const solid = doc.createElementNS(A_NS, 'a:solidFill')
    const clr = doc.createElementNS(A_NS, 'a:srgbClr')
    clr.setAttribute('val', hex)
    solid.appendChild(clr)
    tcPr.insertBefore(solid, anchor)
  } else {
    tcPr.insertBefore(doc.createElementNS(A_NS, 'a:noFill'), anchor)
  }
}

function setTableCellBorders(doc: Document, tc: Element, style: PptxTableCellStyle): void {
  if (typeof style.borderWidthPt !== 'number' && style.borderWidthPt !== null) return
  let tcPr = directChildren(tc, 'tcPr')[0]
  if (!tcPr) {
    tcPr = doc.createElementNS(A_NS, 'a:tcPr')
    tc.appendChild(tcPr)
  }
  const lineNames = ['lnL', 'lnR', 'lnT', 'lnB']
  for (const child of Array.from(tcPr.children)) {
    if (lineNames.includes(child.localName)) tcPr.removeChild(child)
  }
  const width = style.borderWidthPt
  if (width === null) return
  const anchor = tableCellFillAnchor(tcPr)
  const widthEmu = width <= 0 ? 0 : Math.round(Math.max(0.25, Math.min(20, width)) * 12700)
  const colorHex = tableCellHex(style.borderColor) ?? '94A3B8'
  for (const name of lineNames) {
    const line = doc.createElementNS(A_NS, `a:${name}`)
    line.setAttribute('w', String(widthEmu))
    if (widthEmu === 0) {
      line.appendChild(doc.createElementNS(A_NS, 'a:noFill'))
    } else {
      const solid = doc.createElementNS(A_NS, 'a:solidFill')
      const clr = doc.createElementNS(A_NS, 'a:srgbClr')
      clr.setAttribute('val', colorHex)
      solid.appendChild(clr)
      line.appendChild(solid)
    }
    tcPr.insertBefore(line, anchor)
  }
}

function applyCellRunStyle(
  doc: Document,
  rPr: Element,
  style: PptxTableCellStyle,
  fontSize: number | null,
  colorHex: string | null,
): void {
  rPr.setAttribute('b', style.bold ? '1' : '0')
  rPr.setAttribute('i', style.italic ? '1' : '0')
  rPr.setAttribute('u', style.underline ? 'sng' : 'none')
  if (typeof style.strike === 'boolean') {
    rPr.setAttribute('strike', style.strike ? 'sngStrike' : 'noStrike')
  }
  if (fontSize !== null) rPr.setAttribute('sz', String(Math.round(fontSize * 100)))
  const cellFontFamily =
    typeof style.fontFamily === 'string'
      ? style.fontFamily
          .replace(/["\r\n]/g, '')
          .trim()
          .slice(0, 80)
      : null
  const cellSpacing =
    typeof style.letterSpacingPt === 'number' && Number.isFinite(style.letterSpacingPt)
      ? Math.round(Math.max(-100, Math.min(100, style.letterSpacingPt)) * 100)
      : null
  if (cellSpacing !== null) rPr.setAttribute('spc', String(cellSpacing))
  if (cellFontFamily !== null) {
    for (const child of Array.from(rPr.children)) {
      if (child.localName === 'latin' || child.localName === 'ea') rPr.removeChild(child)
    }
    if (cellFontFamily) {
      const fontAnchor = Array.from(rPr.children).find((el) =>
        ['cs', 'sym', 'hlinkClick', 'hlinkMouseOver', 'rtl', 'extLst'].includes(el.localName),
      )
      for (const tag of ['latin', 'ea']) {
        const font = doc.createElementNS(A_NS, `a:${tag}`)
        font.setAttribute('typeface', cellFontFamily)
        if (fontAnchor) rPr.insertBefore(font, fontAnchor)
        else rPr.appendChild(font)
      }
    }
  }
  const cellHighlight = tableCellHex(style.highlight)
  if (cellHighlight || style.highlight === null || style.highlight === '') {
    for (const child of Array.from(rPr.children)) {
      if (child.localName === 'highlight') rPr.removeChild(child)
    }
    if (cellHighlight) {
      const hl = doc.createElementNS(A_NS, 'a:highlight')
      const clr = doc.createElementNS(A_NS, 'a:srgbClr')
      clr.setAttribute('val', cellHighlight)
      hl.appendChild(clr)
      const beforeHl = Array.from(rPr.children).find((el) =>
        [
          'uLnTx',
          'uLn',
          'uFillTx',
          'uFill',
          'latin',
          'ea',
          'cs',
          'sym',
          'hlinkClick',
          'hlinkMouseOver',
          'rtl',
          'extLst',
        ].includes(el.localName),
      )
      if (beforeHl) rPr.insertBefore(hl, beforeHl)
      else rPr.appendChild(hl)
    }
  }
  if (colorHex) {
    for (const child of Array.from(rPr.children)) {
      if (child.localName === 'solidFill') rPr.removeChild(child)
    }
    const solid = doc.createElementNS(A_NS, 'a:solidFill')
    const clr = doc.createElementNS(A_NS, 'a:srgbClr')
    clr.setAttribute('val', colorHex)
    solid.appendChild(clr)
    rPr.insertBefore(solid, rPr.firstChild)
  }
}

function applyTableCellStyle(doc: Document, tc: Element, style: PptxTableCellStyle): void {
  setTableCellFill(doc, tc, style.fill)
  setTableCellBorders(doc, tc, style)
  const txBody = directChildren(tc, 'txBody')[0]
  if (!txBody) return
  const alignRaw =
    style.align === 'center'
      ? 'ctr'
      : style.align === 'right'
        ? 'r'
        : style.align === 'justify'
          ? 'just'
          : 'l'
  const fontSize =
    typeof style.fontSizePt === 'number' && Number.isFinite(style.fontSizePt)
      ? Math.max(1, Math.min(400, style.fontSizePt))
      : null
  const colorHex = tableCellHex(style.color)
  for (const paragraph of directChildren(txBody, 'p')) {
    let pPr = directChildren(paragraph, 'pPr')[0]
    if (!pPr) {
      pPr = doc.createElementNS(A_NS, 'a:pPr')
      paragraph.insertBefore(pPr, paragraph.firstChild)
    }
    pPr.setAttribute('algn', alignRaw)
    const runs = Array.from(paragraph.children).filter(
      (child) => child.localName === 'r' || child.localName === 'fld',
    )
    if (runs.length === 0) {
      let end = directChildren(paragraph, 'endParaRPr')[0]
      if (!end) {
        end = doc.createElementNS(A_NS, 'a:endParaRPr')
        paragraph.appendChild(end)
      }
      applyCellRunStyle(doc, end, style, fontSize, colorHex)
      continue
    }
    for (const run of runs) {
      let rPr = directChildren(run, 'rPr')[0]
      if (!rPr) {
        rPr = doc.createElementNS(A_NS, 'a:rPr')
        run.insertBefore(rPr, run.firstChild)
      }
      applyCellRunStyle(doc, rPr, style, fontSize, colorHex)
    }
  }
}

function applyTableCellStyleEdits(
  doc: Document,
  frames: readonly Element[],
  edits: readonly PptxSlideTableCellStyleEdit[] | undefined,
): PptxPatchReason | null {
  if (!edits || edits.length === 0) return null
  for (const edit of edits) {
    const frame = frames[edit.sourceIndex]
    if (!frame) return 'table-missing'
    const table = descendants(frame, 'tbl')[0]
    if (!table) return 'table-missing'
    const tr = directChildren(table, 'tr')[edit.row]
    if (!tr) return 'cell-missing'
    const tc = directChildren(tr, 'tc')[edit.col]
    if (!tc) return 'cell-missing'
    applyTableCellStyle(doc, tc, edit.style)
  }
  return null
}

function applyTableStructures(
  doc: Document,
  frames: readonly Element[],
  structures: readonly PptxSlideTableStructureEdit[] | undefined,
): PptxPatchReason | null {
  if (!structures || structures.length === 0) return null
  for (const structure of structures) {
    const frame = frames[structure.sourceIndex]
    if (!frame) return 'table-missing'
    const table = descendants(frame, 'tbl')[0]
    if (!table) return 'table-missing'
    for (const op of structure.ops) {
      if (!Number.isInteger(op.index) || op.index < 0) return 'cell-missing'
      const rows = directChildren(table, 'tr')
      const grid = directChildren(table, 'tblGrid')[0]
      const cols = grid ? directChildren(grid, 'gridCol') : []
      if (op.kind === 'insertRow') {
        if (rows.length === 0 || op.index > rows.length) return 'cell-missing'
        const templateIndex = Math.max(0, Math.min(op.index - 1, rows.length - 1))
        const template = rows[templateIndex]
        if (!template) return 'cell-missing'
        const clone = template.cloneNode(true) as Element
        for (const tc of directChildren(clone, 'tc')) blankTableCellClone(tc, doc)
        const anchor = rows[op.index] ?? null
        table.insertBefore(clone, anchor)
        adjustTableFrameExt(frame, 'cy', Number(clone.getAttribute('h')) || 0)
      } else if (op.kind === 'deleteRow') {
        if (op.index >= rows.length) return 'cell-missing'
        if (rows.length <= 1) return 'table-last-cell'
        const target = rows[op.index]
        if (!target) return 'cell-missing'
        const height = Number(target.getAttribute('h')) || 0
        table.removeChild(target)
        adjustTableFrameExt(frame, 'cy', -height)
      } else if (op.kind === 'insertCol') {
        if (!grid || cols.length === 0 || op.index > cols.length) return 'cell-missing'
        const templateIndex = Math.max(0, Math.min(op.index - 1, cols.length - 1))
        const templateCol = cols[templateIndex]
        if (!templateCol) return 'cell-missing'
        const width = Number(templateCol.getAttribute('w')) || 0
        const newCol = doc.createElementNS(A_NS, 'a:gridCol')
        newCol.setAttribute('w', String(width))
        grid.insertBefore(newCol, cols[op.index] ?? null)
        for (const tr of rows) {
          const tcs = directChildren(tr, 'tc')
          if (tcs.length === 0) continue
          const templateTc = tcs[Math.min(templateIndex, tcs.length - 1)]
          if (!templateTc) continue
          const clone = templateTc.cloneNode(true) as Element
          blankTableCellClone(clone, doc)
          tr.insertBefore(clone, tcs[op.index] ?? null)
        }
        adjustTableFrameExt(frame, 'cx', width)
      } else if (op.kind === 'deleteCol') {
        if (!grid || cols.length === 0 || op.index >= cols.length) return 'cell-missing'
        if (cols.length <= 1) return 'table-last-cell'
        const targetCol = cols[op.index]
        if (!targetCol) return 'cell-missing'
        const width = Number(targetCol.getAttribute('w')) || 0
        grid.removeChild(targetCol)
        for (const tr of rows) {
          const tcs = directChildren(tr, 'tc')
          const targetTc = tcs[op.index]
          if (!targetTc) return 'cell-missing'
          tr.removeChild(targetTc)
        }
        adjustTableFrameExt(frame, 'cx', -width)
      } else {
        return 'cell-missing'
      }
    }
  }
  return null
}

function applyTableMerges(
  doc: Document,
  frames: readonly Element[],
  edits: readonly PptxSlideTableMergesEdit[] | undefined,
): PptxPatchReason | null {
  if (!edits || edits.length === 0) return null
  for (const edit of edits) {
    const frame = frames[edit.sourceIndex]
    if (!frame) return 'table-missing'
    const table = descendants(frame, 'tbl')[0]
    if (!table) return 'table-missing'
    const rows = directChildren(table, 'tr')
    const rowCells = rows.map((tr) => directChildren(tr, 'tc'))
    const rowCount = rowCells.length
    const colCount = rowCells[0]?.length ?? 0
    if (rowCount === 0 || colCount === 0) return 'cell-missing'
    for (const cells of rowCells) {
      for (const tc of cells) {
        tc.removeAttribute('gridSpan')
        tc.removeAttribute('rowSpan')
        tc.removeAttribute('hMerge')
        tc.removeAttribute('vMerge')
      }
    }
    const claimed = new Set<string>()
    for (const merge of edit.merges) {
      if (
        !Number.isInteger(merge.row) ||
        !Number.isInteger(merge.col) ||
        !Number.isInteger(merge.rowSpan) ||
        !Number.isInteger(merge.colSpan) ||
        merge.row < 0 ||
        merge.col < 0 ||
        merge.rowSpan < 1 ||
        merge.colSpan < 1 ||
        merge.row + merge.rowSpan > rowCount ||
        merge.col + merge.colSpan > colCount
      ) {
        return 'cell-missing'
      }
      const origin = rowCells[merge.row]?.[merge.col]
      if (!origin) return 'cell-missing'
      for (let r = merge.row; r < merge.row + merge.rowSpan; r += 1) {
        for (let c = merge.col; c < merge.col + merge.colSpan; c += 1) {
          const key = `${r}:${c}`
          if (claimed.has(key)) return 'cell-missing'
          claimed.add(key)
        }
      }
      if (merge.colSpan > 1) origin.setAttribute('gridSpan', String(merge.colSpan))
      if (merge.rowSpan > 1) origin.setAttribute('rowSpan', String(merge.rowSpan))
      for (let r = merge.row; r < merge.row + merge.rowSpan; r += 1) {
        for (let c = merge.col; c < merge.col + merge.colSpan; c += 1) {
          if (r === merge.row && c === merge.col) continue
          const tc = rowCells[r]?.[c]
          if (!tc) return 'cell-missing'
          blankTableCellClone(tc, doc)
          if (r > merge.row) tc.setAttribute('vMerge', '1')
          if (c > merge.col) tc.setAttribute('hMerge', '1')
        }
      }
    }
  }
  return null
}

function applyTableGeometryEdits(
  doc: Document,
  frames: readonly Element[],
  edits: readonly PptxSlideTableGeometryEdit[] | undefined,
  hyperlinkRids?: ReadonlyMap<number, string | null>,
): PptxPatchReason | null {
  if (!edits || edits.length === 0) return null
  for (const edit of edits) {
    const frame = frames[edit.sourceIndex]
    if (!frame) return 'table-missing'
    const table = descendants(frame, 'tbl')[0]
    if (!table) return 'table-missing'
    if (edit.columnWidths) {
      const grid = directChildren(table, 'tblGrid')[0]
      const cols = grid ? directChildren(grid, 'gridCol') : []
      if (!grid || cols.length === 0 || edit.columnWidths.length !== cols.length) {
        return 'cell-missing'
      }
      if (
        edit.columnWidths.some(
          (width) => !Number.isFinite(width) || width <= 0 || width > 50_000_000,
        )
      ) {
        return 'cell-missing'
      }
      let delta = 0
      cols.forEach((col, index) => {
        const next = Math.round(edit.columnWidths![index]!)
        const old = Number(col.getAttribute('w')) || 0
        col.setAttribute('w', String(next))
        delta += next - old
      })
      adjustTableFrameExt(frame, 'cx', delta)
    }
    if (edit.rowHeights) {
      const rows = directChildren(table, 'tr')
      if (rows.length === 0 || edit.rowHeights.length !== rows.length) return 'cell-missing'
      if (
        edit.rowHeights.some(
          (height) => !Number.isFinite(height) || height <= 0 || height > 50_000_000,
        )
      ) {
        return 'cell-missing'
      }
      let delta = 0
      rows.forEach((row, index) => {
        const next = Math.round(edit.rowHeights![index]!)
        const old = Number(row.getAttribute('h')) || 0
        row.setAttribute('h', String(next))
        delta += next - old
      })
      adjustTableFrameExt(frame, 'cy', delta)
    }
    if (edit.hyperlink !== undefined) {
      if (!setShapeHyperlink(doc, frame, hyperlinkRids?.get(edit.sourceIndex) ?? null)) {
        return 'xml-failed'
      }
    }
  }
  return null
}

function applySlideHidden(doc: Document, hidden: boolean | undefined): void {
  if (hidden === undefined) return
  const root = doc.documentElement
  if (hidden) root.setAttribute('show', '0')
  else root.removeAttribute('show')
}

function applySlideTransition(
  doc: Document,
  transition: PptxSlideTransition | null | undefined,
): boolean {
  if (transition === undefined) return true
  const root = doc.documentElement
  for (const child of Array.from(root.children)) {
    if (child.localName === 'transition') root.removeChild(child)
  }
  if (transition === null) return true
  const effects: readonly PptxSlideTransitionEffect[] = ['fade', 'push', 'wipe', 'cut']
  if (!effects.includes(transition.effect)) return false
  const speed: PptxSlideTransitionSpeed =
    transition.speed === 'slow' || transition.speed === 'fast' ? transition.speed : 'med'
  const el = doc.createElementNS(P_NS, 'p:transition')
  el.setAttribute('spd', speed)
  if (typeof transition.advanceMs === 'number' && transition.advanceMs > 0) {
    el.setAttribute('advTm', String(Math.round(transition.advanceMs)))
  }
  const effect = doc.createElementNS(P_NS, `p:${transition.effect}`)
  if (transition.effect === 'push' || transition.effect === 'wipe') effect.setAttribute('dir', 'l')
  el.appendChild(effect)
  const anchor =
    Array.from(root.children).find(
      (child) => child.localName === 'timing' || child.localName === 'extLst',
    ) ?? null
  root.insertBefore(el, anchor)
  return true
}

function applySlideBackground(doc: Document, background: string | null | undefined): boolean {
  if (background === undefined) return true
  const cSld = descendants(doc.documentElement, 'cSld')[0]
  if (!cSld) return false
  for (const child of Array.from(cSld.children)) {
    if (child.localName === 'bg') cSld.removeChild(child)
  }
  if (background === null) return true
  const hex = tableCellHex(background)
  if (!hex) return false
  const bg = doc.createElementNS(P_NS, 'p:bg')
  const bgPr = doc.createElementNS(P_NS, 'p:bgPr')
  const solid = doc.createElementNS(A_NS, 'a:solidFill')
  const clr = doc.createElementNS(A_NS, 'a:srgbClr')
  clr.setAttribute('val', hex)
  solid.appendChild(clr)
  bgPr.appendChild(solid)
  bgPr.appendChild(doc.createElementNS(A_NS, 'a:effectLst'))
  bg.appendChild(bgPr)
  cSld.insertBefore(bg, cSld.firstChild)
  return true
}

function appendSolidFill(doc: Document, rPr: Element, color: string): void {
  const fill = doc.createElementNS(A_NS, 'a:solidFill')
  const clr = doc.createElementNS(A_NS, 'a:srgbClr')
  clr.setAttribute('val', color.toUpperCase())
  fill.appendChild(clr)
  rPr.appendChild(fill)
}

function removeDescendantsByLocalName(root: Element, localNames: readonly string[]): void {
  const set = new Set(localNames)
  for (const node of Array.from(root.getElementsByTagName('*'))) {
    if (set.has(node.localName)) node.parentNode?.removeChild(node)
  }
}

function applyTextStyleRunEdits(
  doc: Document,
  txBody: Element,
  edit: PptxSlideTextStyleEdit,
): boolean {
  let touched = false
  for (const run of descendants(txBody, 'r')) {
    if (descendants(run, 't').length === 0) continue
    let rPr = directChildren(run, 'rPr')[0] ?? descendants(run, 'rPr')[0]
    if (rPr) {
      if (edit.fontSizePt !== undefined) {
        if (edit.fontSizePt === null) rPr.removeAttribute('sz')
        else rPr.setAttribute('sz', String(Math.round(edit.fontSizePt * 100)))
        touched = true
      }
      if (edit.bold !== undefined) {
        if (edit.bold === null) rPr.removeAttribute('b')
        else rPr.setAttribute('b', edit.bold ? '1' : '0')
        touched = true
      }
      if (edit.color !== undefined) {
        removeDescendantsByLocalName(rPr, ['solidFill'])
        if (edit.color) appendSolidFill(doc, rPr, edit.color)
        touched = true
      }
      continue
    }
    const hasSize = edit.fontSizePt !== undefined && edit.fontSizePt !== null
    const hasBold = edit.bold !== undefined && edit.bold !== null
    const hasColor = edit.color !== undefined && edit.color !== null && edit.color.length > 0
    if (!hasSize && !hasBold && !hasColor) continue
    rPr = doc.createElementNS(A_NS, 'a:rPr')
    if (hasSize) rPr.setAttribute('sz', String(Math.round(edit.fontSizePt! * 100)))
    if (hasBold) rPr.setAttribute('b', edit.bold ? '1' : '0')
    if (hasColor) appendSolidFill(doc, rPr, edit.color!)
    run.insertBefore(rPr, run.firstChild)
    touched = true
  }
  return touched
}

function applySlideTextStyleEdits(
  doc: Document,
  spElements: readonly Element[],
  edits: readonly PptxSlideTextStyleEdit[] | undefined,
): PptxPatchReason | null {
  if (!edits || edits.length === 0) return null
  for (const edit of edits) {
    const sp = spElements[edit.sourceIndex]
    if (!sp) return 'shape-missing'
    const txBody = directChildren(sp, 'txBody')[0] ?? descendants(sp, 'txBody')[0]
    if (!txBody) return 'shape-missing'
    applyTextStyleRunEdits(doc, txBody, edit)
  }
  return null
}

function applySlideRichTextEdits(
  doc: Document,
  spElements: readonly Element[],
  edits: readonly PptxSlideRichTextEdit[] | undefined,
): PptxPatchReason | null {
  if (!edits || edits.length === 0) return null
  for (const edit of edits) {
    const sp = spElements[edit.sourceIndex]
    if (!sp) return 'shape-missing'
    const txBody = directChildren(sp, 'txBody')[0] ?? descendants(sp, 'txBody')[0]
    if (!txBody) return 'shape-missing'
    const paragraphs = descendants(txBody, 'p')
    const paragraph = paragraphs[edit.paragraphIndex]
    if (!paragraph) return 'run-missing'
    const runs = descendants(paragraph, 'r').filter((run) => descendants(run, 't').length > 0)
    const run = runs[edit.runIndex]
    if (!run) return 'run-missing'
    let rPr = directChildren(run, 'rPr')[0] ?? descendants(run, 'rPr')[0]
    if (!rPr) {
      rPr = doc.createElementNS(A_NS, 'a:rPr')
      run.insertBefore(rPr, run.firstChild)
    }
    for (const attr of ['b', 'i', 'u', 'sz']) rPr.removeAttribute(attr)
    if (edit.bold !== undefined && edit.bold !== null) rPr.setAttribute('b', edit.bold ? '1' : '0')
    if (edit.italic !== undefined && edit.italic !== null) {
      rPr.setAttribute('i', edit.italic ? '1' : '0')
    }
    if (edit.underline !== undefined && edit.underline !== null) {
      rPr.setAttribute('u', edit.underline ? 'sng' : 'none')
    }
    if (edit.fontSizePt !== undefined && edit.fontSizePt !== null) {
      rPr.setAttribute('sz', String(Math.round(edit.fontSizePt * 100)))
    }
    if (edit.color !== undefined) {
      removeDescendantsByLocalName(rPr, ['solidFill'])
      if (edit.color) appendSolidFill(doc, rPr, edit.color)
    }
    if (edit.fontFace !== undefined) {
      removeDescendantsByLocalName(rPr, ['latin', 'ea', 'cs'])
      if (edit.fontFace) {
        const latin = doc.createElementNS(A_NS, 'a:latin')
        latin.setAttribute('typeface', edit.fontFace)
        const ea = doc.createElementNS(A_NS, 'a:ea')
        ea.setAttribute('typeface', edit.fontFace)
        rPr.appendChild(latin)
        rPr.appendChild(ea)
      }
    }
  }
  return null
}

const PPTX_LAYER_DRAWABLE_LOCALS = new Set([
  'sp',
  'pic',
  'graphicFrame',
  'cxnSp',
  'grpSp',
  'contentPart',
])

function applyShapeLayerDeltaMove(
  spElements: readonly Element[],
  move: Extract<PptxSlideLayerMove, { delta: number }>,
): PptxPatchReason | null {
  const element = spElements[move.sourceIndex]
  if (!element) return 'shape-missing'
  if (!Number.isFinite(move.delta) || move.delta === 0) return null
  const parent = element.parentNode as Element | null
  if (!parent || (parent.localName !== 'spTree' && parent.localName !== 'grpSp')) {
    return 'shape-not-movable'
  }
  const siblings = Array.from(parent.children).filter((child) =>
    PPTX_LAYER_DRAWABLE_LOCALS.has(child.localName),
  )
  const currentPos = siblings.indexOf(element)
  if (currentPos < 0) return 'shape-not-movable'
  const nextPos = Math.max(0, Math.min(siblings.length - 1, currentPos + Math.trunc(move.delta)))
  if (nextPos === currentPos) return null
  const target = siblings[nextPos]!
  parent.removeChild(element)
  if (nextPos > currentPos) parent.insertBefore(element, target.nextSibling)
  else parent.insertBefore(element, target)
  return null
}

interface ShapeElementGeometry {
  readonly x: number
  readonly y: number
  readonly width: number
  readonly height: number
}

function readShapeElementGeometry(sp: Element): ShapeElementGeometry | null {
  const spPr = directChildren(sp, 'spPr')[0]
  const xfrm = spPr ? descendants(spPr, 'xfrm')[0] : descendants(sp, 'xfrm')[0]
  if (!xfrm) return null
  const off = directChildren(xfrm, 'off')[0]
  const ext = directChildren(xfrm, 'ext')[0]
  const x = Number(off?.getAttribute('x'))
  const y = Number(off?.getAttribute('y'))
  const width = Number(ext?.getAttribute('cx'))
  const height = Number(ext?.getAttribute('cy'))
  if (![x, y, width, height].every((value) => Number.isFinite(value))) return null
  if (width <= 0 || height <= 0) return null
  return { x, y, width, height }
}

function createGroupElement(
  doc: Document,
  minX: number,
  minY: number,
  width: number,
  height: number,
  groupId: number,
): Element {
  const grp = doc.createElementNS(P_NS, 'p:grpSp')
  const nv = doc.createElementNS(P_NS, 'p:nvGrpSpPr')
  const cNvPr = doc.createElementNS(P_NS, 'p:cNvPr')
  cNvPr.setAttribute('id', String(groupId))
  cNvPr.setAttribute('name', `组合 ${groupId}`)
  nv.appendChild(cNvPr)
  nv.appendChild(doc.createElementNS(P_NS, 'p:cNvGrpSpPr'))
  nv.appendChild(doc.createElementNS(P_NS, 'p:nvPr'))
  grp.appendChild(nv)
  const grpPr = doc.createElementNS(P_NS, 'p:grpSpPr')
  const xfrm = doc.createElementNS(A_NS, 'a:xfrm')
  const off = doc.createElementNS(A_NS, 'a:off')
  off.setAttribute('x', String(minX))
  off.setAttribute('y', String(minY))
  const ext = doc.createElementNS(A_NS, 'a:ext')
  ext.setAttribute('cx', String(width))
  ext.setAttribute('cy', String(height))
  const chOff = doc.createElementNS(A_NS, 'a:chOff')
  chOff.setAttribute('x', String(minX))
  chOff.setAttribute('y', String(minY))
  const chExt = doc.createElementNS(A_NS, 'a:chExt')
  chExt.setAttribute('cx', String(width))
  chExt.setAttribute('cy', String(height))
  xfrm.appendChild(off)
  xfrm.appendChild(ext)
  xfrm.appendChild(chOff)
  xfrm.appendChild(chExt)
  grpPr.appendChild(xfrm)
  grp.appendChild(grpPr)
  return grp
}

function groupShapesInDoc(doc: Document, sourceIndexes: readonly number[]): boolean {
  const spTree = descendants(doc.documentElement, 'spTree')[0]
  if (!spTree) return false
  const unique = Array.from(new Set(sourceIndexes))
  if (unique.length < 2) return false
  const spElements = descendants(doc.documentElement, 'sp')
  const topChildren = Array.from(spTree.children)
  const selected: { element: Element; childIndex: number; geometry: ShapeElementGeometry }[] = []
  for (const sourceIndex of unique) {
    const element = spElements[sourceIndex]
    if (!element || element.parentNode !== spTree) return false
    const geometry = readShapeElementGeometry(element)
    if (!geometry) return false
    selected.push({ element, childIndex: topChildren.indexOf(element), geometry })
  }
  selected.sort((a, b) => a.childIndex - b.childIndex)
  const minX = Math.min(...selected.map((item) => item.geometry.x))
  const minY = Math.min(...selected.map((item) => item.geometry.y))
  const maxX = Math.max(...selected.map((item) => item.geometry.x + item.geometry.width))
  const maxY = Math.max(...selected.map((item) => item.geometry.y + item.geometry.height))
  const width = maxX - minX
  const height = maxY - minY
  if (width <= 0 || height <= 0) return false
  let maxId = 1
  for (const cNvPr of descendants(doc.documentElement, 'cNvPr')) {
    const numeric = Number.parseInt(cNvPr.getAttribute('id') ?? '', 10)
    if (Number.isFinite(numeric)) maxId = Math.max(maxId, numeric)
  }
  const firstElement = selected[0]!.element
  const group = createGroupElement(doc, minX, minY, width, height, maxId + 1)
  spTree.insertBefore(group, firstElement)
  for (const item of selected) group.appendChild(item.element)
  return true
}

interface GroupXfrmTransform {
  readonly offX: number
  readonly offY: number
  readonly scaleX: number
  readonly scaleY: number
  readonly chOffX: number
  readonly chOffY: number
}

function readGroupTransform(grp: Element): GroupXfrmTransform {
  const xfrm = descendants(grp, 'xfrm')[0]
  const off = xfrm ? directChildren(xfrm, 'off')[0] : undefined
  const ext = xfrm ? directChildren(xfrm, 'ext')[0] : undefined
  const chOff = xfrm ? directChildren(xfrm, 'chOff')[0] : undefined
  const chExt = xfrm ? directChildren(xfrm, 'chExt')[0] : undefined
  const offX = Number(off?.getAttribute('x') ?? 0) || 0
  const offY = Number(off?.getAttribute('y') ?? 0) || 0
  const extCx = Number(ext?.getAttribute('cx') ?? 0) || 0
  const extCy = Number(ext?.getAttribute('cy') ?? 0) || 0
  const chOffX = Number(chOff?.getAttribute('x') ?? 0) || 0
  const chOffY = Number(chOff?.getAttribute('y') ?? 0) || 0
  const chExtCx = Number(chExt?.getAttribute('cx') ?? extCx) || 0
  const chExtCy = Number(chExt?.getAttribute('cy') ?? extCy) || 0
  const scaleX = chExtCx > 0 && extCx > 0 ? extCx / chExtCx : 1
  const scaleY = chExtCy > 0 && extCy > 0 ? extCy / chExtCy : 1
  return { offX, offY, scaleX, scaleY, chOffX, chOffY }
}

function transformElementForUngroup(element: Element, transform: GroupXfrmTransform): Element {
  const clone = element.cloneNode(true) as Element
  const xfrm = descendants(clone, 'xfrm')[0]
  if (!xfrm) return clone
  const off = directChildren(xfrm, 'off')[0]
  const ext = directChildren(xfrm, 'ext')[0]
  if (off) {
    const x = Number(off.getAttribute('x'))
    const y = Number(off.getAttribute('y'))
    if (Number.isFinite(x) && Number.isFinite(y)) {
      off.setAttribute(
        'x',
        String(Math.round(transform.offX + (x - transform.chOffX) * transform.scaleX)),
      )
      off.setAttribute(
        'y',
        String(Math.round(transform.offY + (y - transform.chOffY) * transform.scaleY)),
      )
    }
  }
  if (ext) {
    const cx = Number(ext.getAttribute('cx'))
    const cy = Number(ext.getAttribute('cy'))
    if (Number.isFinite(cx) && Number.isFinite(cy)) {
      ext.setAttribute('cx', String(Math.round(cx * transform.scaleX)))
      ext.setAttribute('cy', String(Math.round(cy * transform.scaleY)))
    }
  }
  return clone
}

function flattenGroupInDoc(grp: Element): Element[] {
  const transform = readGroupTransform(grp)
  const flattened: Element[] = []
  for (const child of Array.from(grp.children)) {
    if (!PPTX_LAYER_DRAWABLE_LOCALS.has(child.localName)) continue
    if (child.localName === 'grpSp') {
      for (const leaf of flattenGroupInDoc(child)) {
        flattened.push(transformElementForUngroup(leaf, transform))
      }
      continue
    }
    flattened.push(transformElementForUngroup(child, transform))
  }
  return flattened
}

function ungroupShapesInDoc(doc: Document, groupIndex: number): boolean {
  const spTree = descendants(doc.documentElement, 'spTree')[0]
  if (!spTree || !Number.isInteger(groupIndex) || groupIndex < 0) return false
  const groups = directChildren(spTree, 'grpSp')
  const target = groups[groupIndex]
  if (!target) return false
  const flattened = flattenGroupInDoc(target)
  if (flattened.length === 0) return false
  const reference = target.nextSibling
  spTree.removeChild(target)
  for (const leaf of flattened) spTree.insertBefore(leaf, reference)
  return true
}

function applyShapeGroupOps(
  doc: Document,
  ops: readonly PptxShapeGroupOp[] | undefined,
): PptxPatchReason | null {
  if (!ops || ops.length === 0) return null
  for (const op of ops) {
    const ok =
      op.kind === 'group'
        ? groupShapesInDoc(doc, op.sourceIndexes)
        : ungroupShapesInDoc(doc, op.groupIndex)
    if (!ok) return 'invalid-group'
  }
  return null
}

function timelineNodeTypeOfTrigger(trigger: PptxTimelineTrigger): string {
  return trigger === 'withPrevious'
    ? 'withEffect'
    : trigger === 'afterPrevious'
      ? 'afterEffect'
      : 'clickEffect'
}

function buildTimelineXml(
  animations: readonly (PptxTimelineEditItem & { shapeId: number })[],
): string {
  let id = 2
  const children = animations
    .map((item) => {
      const preset = PPTX_TIMELINE_PRESET[item.effect]
      const outerId = ++id
      const effectId = ++id
      const behaviorId = ++id
      const extraDelayMs = Math.max(0, Math.min(60000, Math.round(item.delayMs ?? 0)))
      const delay = (item.trigger === 'afterPrevious' ? 0 : 200000) + extraDelayMs
      const repeatCount = Math.max(1, Math.min(10, Math.round(item.repeatCount ?? 1)))
      const repeatAttr = repeatCount > 1 ? ` repeatCount="${repeatCount * 1000}"` : ''
      const easing = item.easing ?? 'none'
      const easingAttr =
        easing === 'easeIn'
          ? ' accel="50000"'
          : easing === 'easeOut'
            ? ' decel="50000"'
            : easing === 'easeInOut'
              ? ' accel="50000" decel="50000"'
              : ''
      const nextCond =
        item.trigger === 'onClick'
          ? '<p:cond evt="onNext" delay="0"><p:tgtEl><p:sldTgt/></p:tgtEl></p:cond>'
          : '<p:cond delay="0"/>'
      const pathDx = Math.max(-2, Math.min(2, Math.round((item.pathDx ?? 0.25) * 1000) / 1000))
      const pathDy = Math.max(-2, Math.min(2, Math.round((item.pathDy ?? 0) * 1000) / 1000))
      const behavior =
        preset.cls === 'path'
          ? `<p:animMotion origin="layout" path="M 0 0 L ${pathDx} ${pathDy} E" pathEditMode="relative" rAng="0" ptsTypes=""><p:cBhvr additive="base"><p:cTn id="${behaviorId}" dur="${item.durationMs}" fill="hold"/><p:tgtEl><p:spTgt spid="${item.shapeId}"/></p:tgtEl><p:attrNameLst><p:attrName>ppt_x</p:attrName><p:attrName>ppt_y</p:attrName></p:attrNameLst></p:cBhvr></p:animMotion>`
          : preset.cls !== 'emph'
            ? `<p:set><p:cBhvr><p:cTn id="${behaviorId}" dur="1" fill="hold"><p:stCondLst><p:cond delay="0"/></p:stCondLst></p:cTn><p:tgtEl><p:spTgt spid="${item.shapeId}"/></p:tgtEl><p:attrNameLst><p:attrName>style.visibility</p:attrName></p:attrNameLst></p:cBhvr><p:to><p:strVal val="visible"/></p:to></p:set>`
            : `<p:animRot by="21600000"><p:cBhvr><p:cTn id="${behaviorId}" dur="${item.durationMs}" fill="hold"/><p:tgtEl><p:spTgt spid="${item.shapeId}"/></p:tgtEl><p:attrNameLst><p:attrName>r</p:attrName></p:attrNameLst></p:cBhvr></p:animRot>`
      return `<p:par><p:cTn id="${outerId}" fill="hold"><p:stCondLst><p:cond delay="${delay}"/></p:stCondLst><p:childTnLst><p:par><p:cTn id="${effectId}" presetID="${preset.id}" presetClass="${preset.cls}" presetSubtype="0" dur="${item.durationMs}"${repeatAttr}${easingAttr} fill="hold" nodeType="${timelineNodeTypeOfTrigger(item.trigger)}"><p:stCondLst><p:cond delay="0"/></p:stCondLst><p:childTnLst>${behavior}</p:childTnLst></p:cTn></p:par></p:childTnLst></p:cTn><p:prevCondLst>${nextCond}</p:prevCondLst></p:par>`
    })
    .join('')
  return `<p:timing><p:tnLst><p:par><p:cTn id="1" dur="indefinite" restart="never" nodeType="tmRoot"><p:childTnLst><p:seq concurrent="1" nextAc="seek"><p:cTn id="2" dur="indefinite" nodeType="mainSeq"><p:childTnLst>${children}</p:childTnLst></p:cTn><p:prevCondLst><p:cond evt="onPrev" delay="0"><p:tgtEl><p:sldTgt/></p:tgtEl></p:cond></p:prevCondLst><p:nextCondLst><p:cond evt="onNext" delay="0"><p:tgtEl><p:sldTgt/></p:tgtEl></p:cond></p:nextCondLst></p:seq></p:childTnLst></p:cTn></p:par></p:tnLst></p:timing>`
}

function applySlideAnimations(
  doc: Document,
  animations: readonly PptxTimelineEditItem[] | undefined,
): PptxPatchReason | null {
  if (animations === undefined) return null
  const spElements = descendants(doc.documentElement, 'sp')
  const resolved: (PptxTimelineEditItem & { shapeId: number })[] = []
  for (const item of animations) {
    const preset = PPTX_TIMELINE_PRESET[item.effect]
    if (
      !preset ||
      !['onClick', 'withPrevious', 'afterPrevious'].includes(item.trigger) ||
      !Number.isFinite(item.durationMs) ||
      item.durationMs < 100 ||
      item.durationMs > 60000
    ) {
      return 'invalid-animation'
    }
    const sp = spElements[item.sourceIndex]
    if (!sp) return 'shape-missing'
    const cNvPr = descendants(sp, 'cNvPr')[0]
    const rawId = cNvPr?.getAttribute('id')
    const shapeId = rawId ? Number(rawId) : NaN
    if (!Number.isFinite(shapeId)) return 'shape-missing'
    resolved.push({ ...item, shapeId })
  }
  const root = doc.documentElement
  for (const child of Array.from(root.children)) {
    if (child.localName === 'timing') root.removeChild(child)
  }
  if (resolved.length === 0) return null
  const timingDoc = parseXml(buildTimelineXml(resolved))
  if (!timingDoc) return 'xml-failed'
  const timingEl = timingDoc.documentElement
  const extLst = directChildren(root, 'extLst')[0]
  if (extLst) root.insertBefore(timingEl, extLst)
  else root.appendChild(timingEl)
  return null
}

function updateSlideLayoutRelationship(
  raw: string | undefined,
  slidePath: string,
  layoutPath: string,
): { readonly xml: string; readonly changed: boolean } | null {
  const fallback = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="${REL_NS}"/>`
  const source = raw ?? fallback
  const doc = parseXml(source)
  if (!doc) return null
  const slideDir = slidePath.slice(0, slidePath.lastIndexOf('/'))
  const target = relativePartTarget(slideDir, layoutPath)
  let changed = false
  let found = false
  for (const rel of descendants(doc.documentElement, 'Relationship')) {
    const type = rel.getAttribute('Type') ?? ''
    if (!type.endsWith('/slideLayout')) continue
    found = true
    if (rel.getAttribute('Target') !== target) {
      rel.setAttribute('Target', target)
      changed = true
    }
  }
  if (!found) {
    let maxRid = 0
    const used = new Set<string>()
    for (const rel of descendants(doc.documentElement, 'Relationship')) {
      const id = rel.getAttribute('Id') ?? ''
      if (id) used.add(id)
      const numeric = /^rId(\d+)$/.exec(id)
      if (numeric?.[1]) maxRid = Math.max(maxRid, Number(numeric[1]))
    }
    let next = maxRid + 1
    while (used.has(`rId${next}`)) next += 1
    const rel = doc.createElementNS(REL_NS, 'Relationship')
    rel.setAttribute('Id', `rId${next}`)
    rel.setAttribute('Type', `${R_NS}/slideLayout`)
    rel.setAttribute('Target', target)
    doc.documentElement.appendChild(rel)
    changed = true
  }
  return changed
    ? { xml: serializeXml(doc, source), changed: true }
    : { xml: source, changed: false }
}

function applySlideTextAutoFitEdits(
  doc: Document,
  spElements: readonly Element[],
  edits: readonly PptxTextAutoFitChange[] | undefined,
): PptxPatchReason | null {
  if (!edits || edits.length === 0) return null
  for (const edit of edits) {
    const sp = spElements[edit.sourceIndex]
    if (!sp) return 'shape-missing'
    const txBody = directChildren(sp, 'txBody')[0]
    if (!txBody) return 'xml-failed'
    let bodyPr = directChildren(txBody, 'bodyPr')[0]
    if (!bodyPr) {
      bodyPr = doc.createElementNS(A_NS, 'a:bodyPr')
      txBody.insertBefore(bodyPr, txBody.firstChild)
    }
    for (const child of Array.from(bodyPr.children)) {
      if (['normAutofit', 'spAutoFit', 'noAutofit'].includes(child.localName)) {
        bodyPr.removeChild(child)
      }
    }
    const tag =
      edit.autoFit === 'shrink' ? 'a:normAutofit' : edit.autoFit === 'shape' ? 'a:spAutoFit' : 'a:noAutofit'
    const autoFitEl = doc.createElementNS(A_NS, tag)
    const trailing = Array.from(bodyPr.children).find((child) =>
      ['scene3d', 'sp3d', 'flatTx', 'extLst'].includes(child.localName),
    )
    if (trailing) bodyPr.insertBefore(autoFitEl, trailing)
    else bodyPr.appendChild(autoFitEl)
  }
  return null
}

function applySlideEdits(
  doc: Document,
  plan: PptxExistingSlidePlan,
  cx: number,
  cy: number,
  imageOps?: PptxSlideImageOps,
  shapeHyperlinkRids?: ReadonlyMap<number, string | null>,
  addedShapeHyperlinkRids?: readonly (string | null)[],
  textHyperlinkRids?: ReadonlyMap<number, string | null>,
  tableHyperlinkRids?: ReadonlyMap<number, string | null>,
  addedTextBoxHyperlinkRids?: readonly (string | null)[],
  addedTableHyperlinkRids?: readonly (string | null)[],
): PptxPatchReason | null {
  if (!applySlideBackground(doc, plan.background)) return 'xml-failed'
  if (!applySlideTransition(doc, plan.transition)) return 'xml-failed'
  applySlideHidden(doc, plan.hidden)
  const textEdits = plan.textEdits
  const cellEdits = plan.cellEdits
  const spElements = descendants(doc.documentElement, 'sp')
  if (textEdits && textEdits.length > 0) {
    for (const edit of textEdits) {
      const sp = spElements[edit.sourceIndex]
      if (!sp) return 'slide-missing'
      const txBody = directChildren(sp, 'txBody')[0]
      if (!txBody) return 'xml-failed'
      rewriteParagraphTexts(doc, txBody, edit.text)
      if (edit.style) applyTextStyle(doc, txBody, edit.style)
      if (edit.hyperlink !== undefined) {
        if (!setShapeHyperlink(doc, sp, textHyperlinkRids?.get(edit.sourceIndex) ?? null))
          return 'xml-failed'
      }
    }
  }
  const textStyleError = applySlideTextStyleEdits(doc, spElements, plan.textStyleEdits)
  if (textStyleError) return textStyleError
  const richTextError = applySlideRichTextEdits(doc, spElements, plan.richTextEdits)
  if (richTextError) return richTextError
  const autoFitError = applySlideTextAutoFitEdits(doc, spElements, plan.textAutoFitEdits)
  if (autoFitError) return autoFitError
  if (plan.boxEdits && plan.boxEdits.length > 0) {
    for (const edit of plan.boxEdits) {
      const sp = spElements[edit.sourceIndex]
      if (!sp || !directChildren(sp, 'txBody')[0]) return 'slide-missing'
      const error = applyTextBoxGeometry(doc, sp, edit.box, cx, cy)
      if (error) return error
    }
  }
  const shapeEditError = applyBasicShapeEdits(
    doc,
    spElements,
    plan.shapeEdits,
    cx,
    cy,
    shapeHyperlinkRids,
  )
  if (shapeEditError) return shapeEditError
  const layerError = applyShapeLayerMoves(doc, spElements, plan.shapeLayerMoves)
  if (layerError) return layerError
  const groupError = applyShapeGroupOps(doc, plan.shapeGroupOps)
  if (groupError) return groupError
  const animationError = applySlideAnimations(doc, plan.animations)
  if (animationError) return animationError
  const frames = descendants(doc.documentElement, 'graphicFrame')
  const structureError = applyTableStructures(doc, frames, plan.tableStructures)
  if (structureError) return structureError
  const geometryError = applyTableGeometryEdits(doc, frames, plan.tableGeometry, tableHyperlinkRids)
  if (geometryError) return geometryError
  const mergeError = applyTableMerges(doc, frames, plan.tableMerges)
  if (mergeError) return mergeError
  if (cellEdits && cellEdits.length > 0) {
    for (const edit of cellEdits) {
      const frame = frames[edit.sourceIndex]
      if (!frame) return 'table-missing'
      const table = descendants(frame, 'tbl')[0]
      if (!table) return 'table-missing'
      const tr = directChildren(table, 'tr')[edit.row]
      if (!tr) return 'cell-missing'
      const tc = directChildren(tr, 'tc')[edit.col]
      if (!tc) return 'cell-missing'
      const txBody = directChildren(tc, 'txBody')[0]
      if (!txBody) return 'cell-missing'
      rewriteParagraphTexts(doc, txBody, edit.text)
    }
  }
  const cellStyleError = applyTableCellStyleEdits(doc, frames, plan.cellStyleEdits)
  if (cellStyleError) return cellStyleError
  const toRemove: Element[] = []
  if (plan.deletedTextSources && plan.deletedTextSources.length > 0) {
    for (const sourceIndex of new Set(plan.deletedTextSources)) {
      const sp = spElements[sourceIndex]
      if (!sp || !directChildren(sp, 'txBody')[0]) return 'slide-missing'
      toRemove.push(sp)
    }
  }
  if (plan.deletedShapeSources && plan.deletedShapeSources.length > 0) {
    for (const sourceIndex of new Set(plan.deletedShapeSources)) {
      const sp = spElements[sourceIndex]
      if (!sp || directChildren(sp, 'txBody')[0]) return 'slide-missing'
      toRemove.push(sp)
    }
  }
  for (const sp of toRemove) sp.parentNode?.removeChild(sp)
  const appendShapeError = appendBasicShapes(doc, plan.addedShapes, cx, cy, addedShapeHyperlinkRids)
  if (appendShapeError) return appendShapeError
  const appendError = appendTextBoxes(doc, plan.addedTextBoxes, cx, cy, addedTextBoxHyperlinkRids)
  if (appendError) return appendError
  if (imageOps) {
    const imageError = applySlideImageOps(doc, imageOps, cx, cy)
    if (imageError) return imageError
  }
  const tablesError = appendNewTables(doc, plan.addedTables, cx, cy, addedTableHyperlinkRids)
  if (tablesError) return tablesError
  return null
}

function filterCopySlideRels(raw: string | undefined): string | undefined {
  if (!raw) return undefined
  const doc = parseXml(raw)
  if (!doc) return undefined
  for (const rel of descendants(doc.documentElement, 'Relationship')) {
    const type = rel.getAttribute('Type') ?? ''
    if (/\/notesSlide$/.test(type) || /\/comments$/.test(type)) {
      rel.parentNode?.removeChild(rel)
    }
  }
  return serializeXml(doc, raw)
}

function layoutRelationshipXml(
  slides: readonly PptxVisualSlide[],
  relsByIndex: ReadonlyMap<number, string>,
): string {
  for (const slide of slides) {
    const raw = relsByIndex.get(slide.index)
    if (!raw) continue
    const doc = parseXml(raw)
    if (!doc) continue
    for (const rel of descendants(doc.documentElement, 'Relationship')) {
      const type = rel.getAttribute('Type') ?? ''
      if (!/\/slideLayout$/.test(type)) continue
      const id = rel.getAttribute('Id')
      const target = rel.getAttribute('Target')
      if (!id || !target) continue
      return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="${REL_NS}"><Relationship Id="${escapeXmlText(id)}" Type="${escapeXmlText(type)}" Target="${escapeXmlText(target)}"/></Relationships>`
    }
  }
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="${REL_NS}"/>`
}

function collectNotesTargets(raw: string | undefined, target: Set<string>): void {
  if (!raw) return
  const doc = parseXml(raw)
  if (!doc) return
  for (const rel of descendants(doc.documentElement, 'Relationship')) {
    if (!/\/notesSlide$/.test(rel.getAttribute('Type') ?? '')) continue
    const path = rel.getAttribute('Target')
    if (path) target.add(resolvePartPath('ppt/slides', path))
  }
}

function notesTargetFromRels(raw: string | undefined): { path: string; relId: string } | null {
  if (!raw) return null
  const doc = parseXml(raw)
  if (!doc) return null
  for (const rel of descendants(doc.documentElement, 'Relationship')) {
    if (!/\/notesSlide$/.test(rel.getAttribute('Type') ?? '')) continue
    const id = rel.getAttribute('Id')
    const target = rel.getAttribute('Target')
    if (id && target) return { path: resolvePartPath('ppt/slides', target), relId: id }
  }
  return null
}

function relativePartTarget(fromDir: string, targetPath: string): string {
  const from = fromDir.split('/').filter(Boolean)
  const to = targetPath.split('/').filter(Boolean)
  let common = 0
  while (common < from.length && common < to.length && from[common] === to[common]) common += 1
  return [...Array.from({ length: from.length - common }, () => '..'), ...to.slice(common)].join(
    '/',
  )
}

function addNotesRelationship(raw: string | undefined, notesPath: string): string | null {
  const fallback = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="${REL_NS}"/>`
  const source = raw ?? fallback
  const doc = parseXml(source)
  if (!doc) return null
  const root = doc.documentElement
  const usedRids = new Set<string>()
  let maxRid = 0
  for (const rel of descendants(root, 'Relationship')) {
    const id = rel.getAttribute('Id') ?? ''
    if (id) usedRids.add(id)
    const numeric = /^rId(\d+)$/.exec(id)
    if (numeric?.[1]) maxRid = Math.max(maxRid, Number(numeric[1]))
    if (/\/notesSlide$/.test(rel.getAttribute('Type') ?? '')) {
      rel.parentNode?.removeChild(rel)
    }
  }
  let nextRid = maxRid + 1
  while (usedRids.has(`rId${nextRid}`)) nextRid += 1
  const rel = doc.createElementNS(REL_NS, 'Relationship')
  rel.setAttribute('Id', `rId${nextRid}`)
  rel.setAttribute('Type', NOTES_SLIDE_REL_TYPE)
  rel.setAttribute('Target', relativePartTarget('ppt/slides', notesPath))
  root.appendChild(rel)
  return serializeXml(doc, source)
}

function buildNotesSlideRelsXml(slidePath: string, masterPath: string): string {
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="${REL_NS}"><Relationship Id="rId1" Type="${R_NS}/slide" Target="${escapeXmlText(relativePartTarget('ppt/notesSlides', slidePath))}"/><Relationship Id="rId2" Type="${NOTES_MASTER_REL_TYPE}" Target="${escapeXmlText(relativePartTarget('ppt/notesSlides', masterPath))}"/></Relationships>`
}

function notesBodyShapeXml(id: number, text: string): string {
  return `<p:sp xmlns:a="${A_NS}" xmlns:p="${P_NS}"><p:nvSpPr><p:cNvPr id="${id}" name="备注占位符 ${id - 1}"/><p:cNvSpPr><a:spLocks noGrp="1"/></p:cNvSpPr><p:nvPr><p:ph type="body" idx="1"/></p:nvPr></p:nvSpPr><p:spPr/><p:txBody><a:bodyPr/><a:lstStyle/>${blankParagraphsXml(text, 12, false)}</p:txBody></p:sp>`
}

function buildNotesSlideXml(text: string): string {
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><p:notes xmlns:a="${A_NS}" xmlns:r="${R_NS}" xmlns:p="${P_NS}"><p:cSld><p:spTree><p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/><a:chOff x="0" y="0"/><a:chExt cx="0" cy="0"/></a:xfrm></p:grpSpPr>${notesBodyShapeXml(2, text)}</p:spTree></p:cSld><p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr></p:notes>`
}

function rewriteNotesXml(xml: string, text: string): string | null {
  const doc = parseXml(xml)
  if (!doc) return null
  const spTree = descendants(doc.documentElement, 'spTree')[0]
  if (!spTree) return buildNotesSlideXml(text)
  let target: Element | null = null
  let fallback: Element | null = null
  for (const sp of descendants(doc.documentElement, 'sp')) {
    const txBody = directChildren(sp, 'txBody')[0]
    if (!txBody) continue
    const phType = descendants(sp, 'ph')[0]?.getAttribute('type') ?? ''
    if (['sldNum', 'hdr', 'ftr', 'dt', 'sldImg'].includes(phType)) continue
    if (phType === 'body') {
      target = sp
      break
    }
    if (!fallback) fallback = sp
  }
  target ??= fallback
  if (target) {
    const txBody = directChildren(target, 'txBody')[0]
    if (!txBody) return null
    rewriteParagraphTexts(doc, txBody, text)
    return serializeXml(doc, xml)
  }
  let maxId = 1
  for (const cNvPr of descendants(doc.documentElement, 'cNvPr')) {
    const numeric = Number.parseInt(cNvPr.getAttribute('id') ?? '', 10)
    if (Number.isFinite(numeric)) maxId = Math.max(maxId, numeric)
  }
  const fragment = parseXml(notesBodyShapeXml(maxId + 1, text))
  if (!fragment?.documentElement) return null
  const element = doc.importNode(fragment.documentElement, true)
  const extLst = directChildren(spTree, 'extLst')[0]
  if (extLst) spTree.insertBefore(element, extLst)
  else spTree.appendChild(element)
  return serializeXml(doc, xml)
}

function buildNotesMasterXml(): string {
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><p:notesMaster xmlns:a="${A_NS}" xmlns:r="${R_NS}" xmlns:p="${P_NS}"><p:cSld><p:bg><p:bgRef idx="1001"><a:schemeClr val="bg1"/></p:bgRef></p:bg><p:spTree><p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/><a:chOff x="0" y="0"/><a:chExt cx="0" cy="0"/></a:xfrm></p:grpSpPr></p:spTree></p:cSld><p:clrMap bg1="lt1" tx1="dk1" bg2="lt2" tx2="dk2" accent1="accent1" accent2="accent2" accent3="accent3" accent4="accent4" accent5="accent5" accent6="accent6" hlink="hlink" folHlink="folHlink"/><p:notesStyle/></p:notesMaster>`
}

function buildNotesMasterRelsXml(themePath: string): string {
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="${REL_NS}"><Relationship Id="rId1" Type="${THEME_REL_TYPE}" Target="${escapeXmlText(relativePartTarget('ppt/notesMasters', themePath))}"/></Relationships>`
}

function scaleSlideXmlToSize(
  xml: string,
  fromCx: number,
  fromCy: number,
  toCx: number,
  toCy: number,
): string | null {
  const doc = parseXml(xml)
  if (!doc) return null
  const sx = toCx / fromCx
  const sy = toCy / fromCy
  const scaleAttr = (el: Element, attr: string, factor: number): void => {
    const raw = el.getAttribute(attr)
    if (raw === null) return
    const value = Number(raw)
    if (!Number.isFinite(value)) return
    el.setAttribute(attr, String(Math.round(value * factor)))
  }
  for (const el of Array.from(doc.getElementsByTagName('*'))) {
    switch (el.localName) {
      case 'off':
      case 'chOff':
        scaleAttr(el, 'x', sx)
        scaleAttr(el, 'y', sy)
        break
      case 'ext':
      case 'chExt':
        scaleAttr(el, 'cx', sx)
        scaleAttr(el, 'cy', sy)
        break
      case 'gridCol':
        scaleAttr(el, 'w', sx)
        break
      case 'tr':
        scaleAttr(el, 'h', sy)
        break
      default:
        break
    }
  }
  return serializeXml(doc, xml)
}

async function patchPptxDeck(
  zip: JSZip,
  deckSlides: readonly PptxDeckSlide[],
  originalDeck: PptxVisualDeck,
  slideSize?: PptxSlideSize,
): Promise<PptxPatchResult> {
  if (deckSlides.length === 0) return { changed: 0, reason: 'no-slides' }
  const requestedCx = Math.round(slideSize?.cx ?? originalDeck.cx)
  const requestedCy = Math.round(slideSize?.cy ?? originalDeck.cy)
  const validSlideSize = requestedCx > 0 && requestedCy > 0
  if (slideSize && !validSlideSize) return { changed: 0, reason: 'xml-failed' }
  const targetCx = validSlideSize ? requestedCx : originalDeck.cx
  const targetCy = validSlideSize ? requestedCy : originalDeck.cy
  const sizeChanged =
    Boolean(slideSize) &&
    (Math.abs(targetCx - originalDeck.cx) > 1 || Math.abs(targetCy - originalDeck.cy) > 1)
  const originalByIndex = new Map(originalDeck.slides.map((slide) => [slide.index, slide]))
  const originalXmlByIndex = new Map<number, string>()
  const originalRelsByIndex = new Map<number, string>()
  for (const slide of originalDeck.slides) {
    if (!slide.slidePath) continue
    const xml = await zip.file(slide.slidePath)?.async('string')
    if (typeof xml === 'string') originalXmlByIndex.set(slide.index, xml)
    const base = slide.slidePath.slice(slide.slidePath.lastIndexOf('/') + 1)
    const rels = await zip.file(`ppt/slides/_rels/${base}.rels`)?.async('string')
    if (typeof rels === 'string') originalRelsByIndex.set(slide.index, rels)
  }

  let maxSlideNum = 0
  zip.forEach((path, file) => {
    if (file.dir) return
    const match = /^ppt\/slides\/slide(\d+)\.xml$/.exec(path)
    if (match) maxSlideNum = Math.max(maxSlideNum, Number(match[1]))
  })
  let nextSlideNum = maxSlideNum + 1
  let maxNotesNum = 0
  zip.forEach((path, file) => {
    if (file.dir) return
    const match = /^ppt\/notesSlides\/notesSlide(\d+)\.xml$/.exec(path)
    if (match) maxNotesNum = Math.max(maxNotesNum, Number(match[1]))
  })
  let nextNotesNum = maxNotesNum + 1
  const blankLayoutRels = layoutRelationshipXml(originalDeck.slides, originalRelsByIndex)
  let maxMediaNum = 0
  zip.forEach((path, file) => {
    if (file.dir) return
    const match = /^ppt\/media\/image(\d+)\./.exec(path)
    if (match) maxMediaNum = Math.max(maxMediaNum, Number(match[1]))
  })
  const imageState: PptxImageWriteState = {
    nextMediaNumber: maxMediaNum + 1,
    defaults: new Map<string, string>(),
  }

  const prepared: { path: string; xml: string; relsXml?: string }[] = []
  const outputPaths = new Set<string>()
  const keptOrder: number[] = []
  let added = 0
  let contentEdits = 0
  let notesMasterPath: string | null = null
  let createdNotesMasterPath = ''
  const newNotesWrites: { path: string; xml: string }[] = []
  const newContentOverrides = new Map<string, string>()

  const ensureNotesMaster = (): string => {
    if (notesMasterPath) return notesMasterPath
    const existing = Object.keys(zip.files).find((path) =>
      /^ppt\/notesMasters\/notesMaster\d+\.xml$/.test(path),
    )
    if (existing) {
      notesMasterPath = existing
      return existing
    }
    const path = 'ppt/notesMasters/notesMaster1.xml'
    zip.file(path, buildNotesMasterXml())
    const themePath =
      Object.keys(zip.files).find((entry) => /^ppt\/theme\/theme\d+\.xml$/.test(entry)) ?? null
    if (themePath) {
      zip.file('ppt/notesMasters/_rels/notesMaster1.xml.rels', buildNotesMasterRelsXml(themePath))
    }
    notesMasterPath = path
    createdNotesMasterPath = path
    newContentOverrides.set(path, NOTES_MASTER_CONTENT_TYPE)
    return path
  }

  const createNotesSlide = (slidePath: string, text: string): string | null => {
    const masterPath = ensureNotesMaster()
    const path = `ppt/notesSlides/notesSlide${nextNotesNum++}.xml`
    const base = path.slice(path.lastIndexOf('/') + 1)
    newNotesWrites.push({ path, xml: buildNotesSlideXml(text) })
    newNotesWrites.push({
      path: `ppt/notesSlides/_rels/${base}.rels`,
      xml: buildNotesSlideRelsXml(slidePath, masterPath),
    })
    newContentOverrides.set(path, NOTES_SLIDE_CONTENT_TYPE)
    return path
  }

  for (const spec of deckSlides) {
    if (spec.kind === 'blank') {
      const path = `ppt/slides/slide${nextSlideNum++}.xml`
      let relsXml = blankLayoutRels
      let blankShapeHyperlinkRids: (string | null)[] | undefined
      if (spec.extraShapes?.some((shape) => shape.hyperlink !== undefined)) {
        blankShapeHyperlinkRids = []
        for (const shape of spec.extraShapes) {
          if (shape.hyperlink === undefined) {
            blankShapeHyperlinkRids.push(null)
            continue
          }
          const normalized = normalizePptxHyperlink(shape.hyperlink)
          if (normalized === undefined) return { changed: 0, reason: 'hyperlink-invalid' }
          if (normalized === null) {
            blankShapeHyperlinkRids.push(null)
            continue
          }
          const added = addHyperlinkRelationship(relsXml, normalized)
          if (!added) return { changed: 0, reason: 'xml-failed' }
          relsXml = added.rels
          blankShapeHyperlinkRids.push(added.rid)
        }
      }
      const textLinkAllocation = allocateNewHyperlinks(spec.extraTextBoxes, relsXml)
      if (textLinkAllocation.error) {
        return { changed: 0, reason: textLinkAllocation.error }
      }
      if (textLinkAllocation.rels !== undefined) relsXml = textLinkAllocation.rels
      const tableLinkAllocation = allocateNewHyperlinks(spec.addedTables, relsXml)
      if (tableLinkAllocation.error) {
        return { changed: 0, reason: tableLinkAllocation.error }
      }
      if (tableLinkAllocation.rels !== undefined) relsXml = tableLinkAllocation.rels
      let xml = buildBlankSlideXml(
        originalDeck.cx,
        originalDeck.cy,
        spec.title,
        spec.body ?? '',
        spec.titleStyle,
        spec.bodyStyle,
        spec.extraTextBoxes,
        spec.extraShapes,
        spec.addedTables,
        spec.background,
        spec.transition,
        spec.hidden,
        blankShapeHyperlinkRids,
        textLinkAllocation.rids,
        tableLinkAllocation.rids,
      )
      if (!xml) return { changed: 0, reason: 'xml-failed' }
      if (spec.background && tableCellHex(spec.background)) contentEdits += 1
      if (spec.transition) contentEdits += 1
      if (spec.hidden) contentEdits += 1
      if (spec.notes && spec.notes.length > 0) {
        const notesPath = createNotesSlide(path, spec.notes)
        if (!notesPath) return { changed: 0, reason: 'xml-failed' }
        const nextRels = addNotesRelationship(relsXml, notesPath)
        if (!nextRels) return { changed: 0, reason: 'xml-failed' }
        relsXml = nextRels
        contentEdits += 1
      }
      if (spec.extraImages && spec.extraImages.length > 0) {
        const preparedImages = prepareSlideImages(
          zip,
          imageState,
          relsXml,
          { addedImages: spec.extraImages },
          originalDeck.cx,
          originalDeck.cy,
        )
        if ('error' in preparedImages) {
          return { changed: 0, reason: preparedImages.error }
        }
        if (preparedImages.rels !== undefined) relsXml = preparedImages.rels
        const doc = parseXml(xml)
        if (!doc) return { changed: 0, reason: 'xml-failed' }
        const error = applySlideImageOps(doc, preparedImages.ops, originalDeck.cx, originalDeck.cy)
        if (error) return { changed: 0, reason: error }
        xml = serializeXml(doc, xml)
        contentEdits += preparedImages.count
      }
      prepared.push({ path, xml, relsXml })
      outputPaths.add(path)
      added += 1
      contentEdits += spec.extraTextBoxes?.length ?? 0
      contentEdits += spec.extraShapes?.length ?? 0
      contentEdits += spec.addedTables?.length ?? 0
      continue
    }
    const source = originalByIndex.get(spec.sourceIndex)
    const rawXml = originalXmlByIndex.get(spec.sourceIndex)
    if (!source?.slidePath || rawXml === undefined) {
      return { changed: 0, reason: 'slide-missing' }
    }
    const imageEditCount =
      (spec.imageEdits?.length ?? 0) +
      (spec.imageBoxEdits?.length ?? 0) +
      (spec.imageLayerMoves?.length ?? 0) +
      (spec.deletedImageSources?.length ?? 0) +
      (spec.addedImages?.length ?? 0)
    const shapeEditCount =
      (spec.shapeEdits?.length ?? 0) +
      (spec.deletedShapeSources?.length ?? 0) +
      (spec.addedShapes?.length ?? 0) +
      (spec.shapeLayerMoves?.length ?? 0)
    const editCount =
      (spec.textEdits?.length ?? 0) +
      (spec.cellEdits?.length ?? 0) +
      (spec.cellStyleEdits?.length ?? 0) +
      (spec.tableStructures?.reduce((sum, item) => sum + item.ops.length, 0) ?? 0) +
      (spec.tableGeometry?.length ?? 0) +
      (spec.tableMerges?.length ?? 0) +
      (spec.background !== undefined ? 1 : 0) +
      (spec.transition !== undefined ? 1 : 0) +
      (spec.hidden !== undefined ? 1 : 0) +
      (spec.boxEdits?.length ?? 0) +
      (spec.deletedTextSources?.length ?? 0) +
      (spec.addedTextBoxes?.length ?? 0) +
      (spec.textStyleEdits?.length ?? 0) +
      (spec.richTextEdits?.length ?? 0) +
      (spec.textAutoFitEdits?.length ?? 0) +
      (spec.shapeGroupOps?.length ?? 0) +
      (spec.animations !== undefined ? 1 : 0) +
      imageEditCount +
      shapeEditCount +
      (spec.addedTables?.length ?? 0)
    const targetPath =
      spec.kind === 'keep' ? source.slidePath : `ppt/slides/slide${nextSlideNum++}.xml`
    let relsXml: string | undefined =
      spec.kind === 'copy'
        ? filterCopySlideRels(originalRelsByIndex.get(spec.sourceIndex))
        : undefined
    let workingRels: string | undefined = relsXml ?? originalRelsByIndex.get(spec.sourceIndex)
    if (spec.kind === 'keep') {
      if (outputPaths.has(source.slidePath)) return { changed: 0, reason: 'deck-failed' }
      if (spec.layoutPath !== undefined) {
        if (
          !/^ppt\/slideLayouts\/slideLayout\d+\.xml$/.test(spec.layoutPath) ||
          !zip.file(spec.layoutPath)
        ) {
          return { changed: 0, reason: 'layout-missing' }
        }
        const updated = updateSlideLayoutRelationship(
          workingRels,
          source.slidePath,
          spec.layoutPath,
        )
        if (!updated) return { changed: 0, reason: 'xml-failed' }
        if (updated.changed) {
          relsXml = updated.xml
          workingRels = updated.xml
          contentEdits += 1
        }
      }
      if (spec.notes !== undefined) {
        const sourceRels = originalRelsByIndex.get(spec.sourceIndex)
        const existingTarget = notesTargetFromRels(sourceRels)
        const existingFile = existingTarget ? zip.file(existingTarget.path) : null
        if (existingTarget && existingFile) {
          const currentXml = await existingFile.async('string')
          const updatedXml = rewriteNotesXml(currentXml, spec.notes)
          if (updatedXml === null) return { changed: 0, reason: 'xml-failed' }
          newNotesWrites.push({ path: existingTarget.path, xml: updatedXml })
          contentEdits += 1
        } else if (spec.notes.length > 0) {
          const notesPath = createNotesSlide(source.slidePath, spec.notes)
          if (!notesPath) return { changed: 0, reason: 'xml-failed' }
          const nextRels = addNotesRelationship(workingRels, notesPath)
          if (!nextRels) return { changed: 0, reason: 'xml-failed' }
          relsXml = nextRels
          workingRels = nextRels
          contentEdits += 1
        }
      }
    } else if (spec.notes && spec.notes.length > 0) {
      const notesPath = createNotesSlide(targetPath, spec.notes)
      if (!notesPath) return { changed: 0, reason: 'xml-failed' }
      const nextRels = addNotesRelationship(workingRels, notesPath)
      if (!nextRels) return { changed: 0, reason: 'xml-failed' }
      relsXml = nextRels
      workingRels = nextRels
      contentEdits += 1
    }
    let imageOps: PptxSlideImageOps | undefined
    if (imageEditCount > 0) {
      const preparedImages = prepareSlideImages(
        zip,
        imageState,
        workingRels,
        spec,
        originalDeck.cx,
        originalDeck.cy,
      )
      if ('error' in preparedImages) {
        return { changed: 0, reason: preparedImages.error }
      }
      if (preparedImages.rels !== undefined) {
        relsXml = preparedImages.rels
        workingRels = preparedImages.rels
      }
      imageOps = preparedImages.ops
    }
    const shapeHyperlinkRids = new Map<number, string | null>()
    if (spec.shapeEdits?.some((edit) => edit.hyperlink !== undefined)) {
      for (const edit of spec.shapeEdits) {
        if (edit.hyperlink === undefined) continue
        const normalized = normalizePptxHyperlink(edit.hyperlink)
        if (normalized === undefined) return { changed: 0, reason: 'hyperlink-invalid' }
        if (normalized === null) {
          shapeHyperlinkRids.set(edit.sourceIndex, null)
          continue
        }
        const added = addHyperlinkRelationship(workingRels, normalized)
        if (!added) return { changed: 0, reason: 'xml-failed' }
        workingRels = added.rels
        relsXml = added.rels
        shapeHyperlinkRids.set(edit.sourceIndex, added.rid)
      }
    }
    let addedShapeHyperlinkRids: (string | null)[] | undefined
    if (spec.addedShapes?.some((shape) => shape.hyperlink !== undefined)) {
      addedShapeHyperlinkRids = []
      for (const shape of spec.addedShapes) {
        if (shape.hyperlink === undefined) {
          addedShapeHyperlinkRids.push(null)
          continue
        }
        const normalized = normalizePptxHyperlink(shape.hyperlink)
        if (normalized === undefined) return { changed: 0, reason: 'hyperlink-invalid' }
        if (normalized === null) {
          addedShapeHyperlinkRids.push(null)
          continue
        }
        const added = addHyperlinkRelationship(workingRels, normalized)
        if (!added) return { changed: 0, reason: 'xml-failed' }
        workingRels = added.rels
        relsXml = added.rels
        addedShapeHyperlinkRids.push(added.rid)
      }
    }
    const addedTextLinkAllocation = allocateNewHyperlinks(spec.addedTextBoxes, workingRels)
    if (addedTextLinkAllocation.error) {
      return { changed: 0, reason: addedTextLinkAllocation.error }
    }
    if (addedTextLinkAllocation.rels !== undefined) {
      workingRels = addedTextLinkAllocation.rels
      relsXml = addedTextLinkAllocation.rels
    }
    const addedTableLinkAllocation = allocateNewHyperlinks(spec.addedTables, workingRels)
    if (addedTableLinkAllocation.error) {
      return { changed: 0, reason: addedTableLinkAllocation.error }
    }
    if (addedTableLinkAllocation.rels !== undefined) {
      workingRels = addedTableLinkAllocation.rels
      relsXml = addedTableLinkAllocation.rels
    }
    const textHyperlinkRids = new Map<number, string | null>()
    if (spec.textEdits?.some((edit) => edit.hyperlink !== undefined)) {
      for (const edit of spec.textEdits) {
        if (edit.hyperlink === undefined) continue
        const normalized = normalizePptxHyperlink(edit.hyperlink)
        if (normalized === undefined) return { changed: 0, reason: 'hyperlink-invalid' }
        if (normalized === null) {
          textHyperlinkRids.set(edit.sourceIndex, null)
          continue
        }
        const added = addHyperlinkRelationship(workingRels, normalized)
        if (!added) return { changed: 0, reason: 'xml-failed' }
        workingRels = added.rels
        relsXml = added.rels
        textHyperlinkRids.set(edit.sourceIndex, added.rid)
      }
    }
    const tableHyperlinkRids = new Map<number, string | null>()
    if (spec.tableGeometry?.some((edit) => edit.hyperlink !== undefined)) {
      for (const edit of spec.tableGeometry) {
        if (edit.hyperlink === undefined) continue
        const normalized = normalizePptxHyperlink(edit.hyperlink)
        if (normalized === undefined) return { changed: 0, reason: 'hyperlink-invalid' }
        if (normalized === null) {
          tableHyperlinkRids.set(edit.sourceIndex, null)
          continue
        }
        const added = addHyperlinkRelationship(workingRels, normalized)
        if (!added) return { changed: 0, reason: 'xml-failed' }
        workingRels = added.rels
        relsXml = added.rels
        tableHyperlinkRids.set(edit.sourceIndex, added.rid)
      }
    }
    let xml = rawXml
    if (editCount > 0) {
      const doc = parseXml(rawXml)
      if (!doc) return { changed: 0, reason: 'xml-failed' }
      const error = applySlideEdits(
        doc,
        spec,
        originalDeck.cx,
        originalDeck.cy,
        imageOps,
        shapeHyperlinkRids,
        addedShapeHyperlinkRids,
        textHyperlinkRids,
        tableHyperlinkRids,
        addedTextLinkAllocation.rids,
        addedTableLinkAllocation.rids,
      )
      if (error) return { changed: 0, reason: error }
      xml = serializeXml(doc, rawXml)
      contentEdits += editCount
    }
    if (spec.kind === 'keep') {
      prepared.push({
        path: targetPath,
        xml,
        ...(relsXml !== undefined ? { relsXml } : {}),
      })
      outputPaths.add(targetPath)
      keptOrder.push(spec.sourceIndex)
    } else {
      prepared.push({
        path: targetPath,
        xml,
        ...(relsXml !== undefined ? { relsXml } : {}),
      })
      outputPaths.add(targetPath)
      added += 1
    }
  }

  const removedPaths = originalDeck.slides
    .map((slide) => slide.slidePath)
    .filter((path): path is string => !!path && !outputPaths.has(path))
  const candidateNotes = new Set<string>()
  for (const slide of originalDeck.slides) {
    if (slide.slidePath && removedPaths.includes(slide.slidePath)) {
      collectNotesTargets(originalRelsByIndex.get(slide.index), candidateNotes)
    }
  }
  for (const path of removedPaths) {
    zip.remove(path)
    const base = path.slice(path.lastIndexOf('/') + 1)
    zip.remove(`ppt/slides/_rels/${base}.rels`)
  }

  if (sizeChanged) {
    for (const item of prepared) {
      const scaled = scaleSlideXmlToSize(
        item.xml,
        originalDeck.cx,
        originalDeck.cy,
        targetCx,
        targetCy,
      )
      if (!scaled) return { changed: 0, reason: 'xml-failed' }
      item.xml = scaled
    }
  }
  for (const item of prepared) {
    zip.file(item.path, item.xml)
    if (item.relsXml !== undefined) {
      const base = item.path.slice(item.path.lastIndexOf('/') + 1)
      zip.file(`ppt/slides/_rels/${base}.rels`, item.relsXml)
    }
  }
  for (const item of newNotesWrites) {
    zip.file(item.path, item.xml)
  }

  const referencedNotes = new Set<string>()
  for (const path of Object.keys(zip.files)) {
    if (!/^ppt\/slides\/_rels\/[^/]+\.rels$/.test(path)) continue
    const raw = await zip.file(path)?.async('string')
    collectNotesTargets(raw, referencedNotes)
  }
  const removedParts = new Set(removedPaths)
  for (const notePath of candidateNotes) {
    if (referencedNotes.has(notePath)) continue
    if (zip.file(notePath)) {
      zip.remove(notePath)
      removedParts.add(notePath)
    }
    const base = notePath.slice(notePath.lastIndexOf('/') + 1)
    const noteRels = `ppt/notesSlides/_rels/${base}.rels`
    if (zip.file(noteRels)) zip.remove(noteRels)
  }

  const presEntry = zip.file('ppt/presentation.xml')
  if (!presEntry) return { changed: 0, reason: 'deck-failed' }
  const presRaw = await presEntry.async('string')
  const presDoc = parseXml(presRaw)
  if (!presDoc) return { changed: 0, reason: 'xml-failed' }

  const relsEntry = zip.file('ppt/_rels/presentation.xml.rels')
  const relsRaw = relsEntry
    ? await relsEntry.async('string')
    : `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="${REL_NS}"/>`
  const relsDoc = parseXml(relsRaw)
  if (!relsDoc) return { changed: 0, reason: 'xml-failed' }
  const originalSlideRidByPath = new Map<string, string>()
  for (const rel of descendants(relsDoc.documentElement, 'Relationship')) {
    const type = rel.getAttribute('Type') ?? ''
    if (!(type === SLIDE_REL_TYPE || /\/slide$/.test(type))) continue
    const id = rel.getAttribute('Id')
    const target = rel.getAttribute('Target')
    if (!id || !target) continue
    const path = target.startsWith('/')
      ? resolvePartPath('', target)
      : resolvePartPath('ppt', target)
    if (!originalSlideRidByPath.has(path)) originalSlideRidByPath.set(path, id)
  }
  const usedRids = new Set<string>()
  for (const rel of descendants(relsDoc.documentElement, 'Relationship')) {
    const type = rel.getAttribute('Type') ?? ''
    if (type === SLIDE_REL_TYPE || /\/slide$/.test(type)) {
      rel.parentNode?.removeChild(rel)
      continue
    }
    const id = rel.getAttribute('Id')
    if (id) usedRids.add(id)
  }
  const reusedSlideRids = new Map<string, string>()
  for (const item of prepared) {
    const rid = originalSlideRidByPath.get(item.path)
    if (!rid) continue
    reusedSlideRids.set(item.path, rid)
    usedRids.add(rid)
  }
  let nextRidNum = 1
  const allocateRid = (): string => {
    while (usedRids.has(`rId${nextRidNum}`)) nextRidNum += 1
    const rid = `rId${nextRidNum}`
    usedRids.add(rid)
    return rid
  }
  const outputRids: string[] = []
  for (const item of prepared) {
    const rid = reusedSlideRids.get(item.path) ?? allocateRid()
    outputRids.push(rid)
    const rel = relsDoc.createElementNS(REL_NS, 'Relationship')
    rel.setAttribute('Id', rid)
    rel.setAttribute('Type', SLIDE_REL_TYPE)
    rel.setAttribute('Target', item.path.startsWith('ppt/') ? item.path.slice(4) : item.path)
    relsDoc.documentElement.appendChild(rel)
  }
  let notesMasterRelId: string | null = null
  if (createdNotesMasterPath) {
    notesMasterRelId = allocateRid()
    const rel = relsDoc.createElementNS(REL_NS, 'Relationship')
    rel.setAttribute('Id', notesMasterRelId)
    rel.setAttribute('Type', NOTES_MASTER_REL_TYPE)
    rel.setAttribute(
      'Target',
      createdNotesMasterPath.startsWith('ppt/')
        ? createdNotesMasterPath.slice(4)
        : createdNotesMasterPath,
    )
    relsDoc.documentElement.appendChild(rel)
  }

  const root = presDoc.documentElement
  if (notesMasterRelId) {
    let notesMasterList = Array.from(root.children).find(
      (el) => el.localName === 'notesMasterIdLst',
    )
    if (!notesMasterList) {
      notesMasterList = presDoc.createElementNS(P_NS, 'p:notesMasterIdLst')
      const before = Array.from(root.children).find((el) =>
        [
          'handoutMasterIdLst',
          'sldIdLst',
          'sldSz',
          'notesSz',
          'smartTags',
          'embeddedFontLst',
          'custShowLst',
          'photoAlbum',
          'custDataLst',
          'kinsoku',
          'defaultTextStyle',
          'modifyVerifier',
          'extLst',
        ].includes(el.localName),
      )
      if (before) root.insertBefore(notesMasterList, before)
      else root.appendChild(notesMasterList)
    }
    while (notesMasterList.firstChild) notesMasterList.removeChild(notesMasterList.firstChild)
    const notesMasterId = presDoc.createElementNS(P_NS, 'p:notesMasterId')
    notesMasterId.setAttributeNS(R_NS, 'r:id', notesMasterRelId)
    notesMasterList.appendChild(notesMasterId)
  }
  const existingList = Array.from(root.children).find((el) => el.localName === 'sldIdLst')
  const sldIdLst = existingList ?? presDoc.createElementNS(P_NS, 'p:sldIdLst')
  if (!existingList) {
    const before = Array.from(root.children).find((el) =>
      [
        'sldSz',
        'notesSz',
        'smartTags',
        'embeddedFontLst',
        'custShowLst',
        'photoAlbum',
        'custDataLst',
        'kinsoku',
        'defaultTextStyle',
        'modifyVerifier',
        'extLst',
      ].includes(el.localName),
    )
    if (before) root.insertBefore(sldIdLst, before)
    else root.appendChild(sldIdLst)
  }
  while (sldIdLst.firstChild) sldIdLst.removeChild(sldIdLst.firstChild)
  prepared.forEach((_, index) => {
    const el = presDoc.createElementNS(P_NS, 'p:sldId')
    el.setAttribute('id', String(256 + index))
    el.setAttributeNS(R_NS, 'r:id', outputRids[index] ?? '')
    sldIdLst.appendChild(el)
  })
  if (sizeChanged) {
    let sldSz = Array.from(root.children).find((el) => el.localName === 'sldSz')
    if (!sldSz) {
      sldSz = presDoc.createElementNS(P_NS, 'p:sldSz')
      const before = Array.from(root.children).find((el) =>
        [
          'notesSz',
          'smartTags',
          'embeddedFontLst',
          'custShowLst',
          'photoAlbum',
          'custDataLst',
          'kinsoku',
          'defaultTextStyle',
          'modifyVerifier',
          'extLst',
        ].includes(el.localName),
      )
      if (before) root.insertBefore(sldSz, before)
      else root.appendChild(sldSz)
    }
    sldSz.setAttribute('cx', String(targetCx))
    sldSz.setAttribute('cy', String(targetCy))
  }
  zip.file('ppt/_rels/presentation.xml.rels', serializeXml(relsDoc, relsRaw))
  zip.file('ppt/presentation.xml', serializeXml(presDoc, presRaw))

  const ctEntry = zip.file('[Content_Types].xml')
  if (ctEntry) {
    const ctRaw = await ctEntry.async('string')
    const ctDoc = parseXml(ctRaw)
    if (ctDoc) {
      for (const override of descendants(ctDoc.documentElement, 'Override')) {
        const partName = override.getAttribute('PartName') ?? ''
        if (removedParts.has(partName.replace(/^\//, ''))) {
          override.parentNode?.removeChild(override)
        }
      }
      const existingExtensions = new Set(
        descendants(ctDoc.documentElement, 'Default').map((entry) =>
          (entry.getAttribute('Extension') ?? '').toLowerCase(),
        ),
      )
      const firstOverride = descendants(ctDoc.documentElement, 'Override')[0] ?? null
      for (const [extension, contentType] of imageState.defaults) {
        if (existingExtensions.has(extension.toLowerCase())) continue
        const defaultEntry = ctDoc.createElementNS(
          'http://schemas.openxmlformats.org/package/2006/content-types',
          'Default',
        )
        defaultEntry.setAttribute('Extension', extension)
        defaultEntry.setAttribute('ContentType', contentType)
        if (firstOverride) ctDoc.documentElement.insertBefore(defaultEntry, firstOverride)
        else ctDoc.documentElement.appendChild(defaultEntry)
        existingExtensions.add(extension.toLowerCase())
      }
      const existing = new Set(
        descendants(ctDoc.documentElement, 'Override').map(
          (override) => override.getAttribute('PartName') ?? '',
        ),
      )
      for (const item of prepared) {
        const partName = `/${item.path}`
        if (existing.has(partName)) continue
        const override = ctDoc.createElementNS(
          'http://schemas.openxmlformats.org/package/2006/content-types',
          'Override',
        )
        override.setAttribute('PartName', partName)
        override.setAttribute('ContentType', SLIDE_CONTENT_TYPE)
        ctDoc.documentElement.appendChild(override)
        existing.add(partName)
      }
      for (const [path, contentType] of newContentOverrides) {
        const partName = `/${path}`
        if (existing.has(partName)) continue
        const override = ctDoc.createElementNS(
          'http://schemas.openxmlformats.org/package/2006/content-types',
          'Override',
        )
        override.setAttribute('PartName', partName)
        override.setAttribute('ContentType', contentType)
        ctDoc.documentElement.appendChild(override)
        existing.add(partName)
      }
      zip.file('[Content_Types].xml', serializeXml(ctDoc, ctRaw))
    }
  }

  let reordered = false
  const keptSet = new Set(keptOrder)
  const expectedKeptOrder = originalDeck.slides
    .map((slide) => slide.index)
    .filter((index) => keptSet.has(index))
  reordered = keptOrder.some((value, index) => value !== expectedKeptOrder[index])
  const changed =
    contentEdits + added + removedPaths.length + (reordered ? 1 : 0) + (sizeChanged ? 1 : 0)

  try {
    const bytes = await zip.generateAsync({
      type: 'uint8array',
      compression: 'DEFLATE',
      compressionOptions: { level: 6 },
    })
    return { bytes, changed }
  } catch {
    return { changed: 0, reason: 'zip-failed' }
  }
}

async function applyPptxChartObjectOps(
  buffer: ArrayBuffer,
  ops: readonly PptxChartObjectOp[],
): Promise<{ bytes?: Uint8Array; changed: number; reason?: PptxPatchReason }> {
  let deck: PptxVisualDeck
  try {
    deck = await parsePptxVisual(buffer)
  } catch {
    return { changed: 0, reason: 'zip-failed' }
  }
  if (deck.slides.length === 0) return { changed: 0, reason: 'no-slides' }
  let JSZipCtor: typeof JSZip
  try {
    JSZipCtor = await loadZip()
  } catch {
    return { changed: 0, reason: 'zip-failed' }
  }
  let zip: JSZip
  try {
    zip = await JSZipCtor.loadAsync(buffer)
  } catch {
    return { changed: 0, reason: 'zip-failed' }
  }
  const slideRelsPathOf = (slidePath: string): string => {
    const dir = slidePath.slice(0, slidePath.lastIndexOf('/'))
    const base = slidePath.slice(slidePath.lastIndexOf('/') + 1)
    return `${dir}/_rels/${base}.rels`
  }
  let changed = 0
  for (const op of ops) {
    if (
      !Number.isInteger(op.slideIndex) ||
      op.slideIndex < 0 ||
      op.slideIndex >= deck.slides.length
    ) {
      return { changed: 0, reason: 'slide-missing' }
    }
    const slide = deck.slides[op.slideIndex]!
    const slidePath = slide.slidePath
    if (!slidePath) return { changed: 0, reason: 'slide-missing' }
    const entry = zip.file(slidePath)
    if (!entry) return { changed: 0, reason: 'slide-missing' }
    const xml = await entry.async('string')
    const doc = parseXml(xml)
    if (!doc) return { changed: 0, reason: 'xml-failed' }
    const chartFrames = descendants(doc.documentElement, 'graphicFrame').filter(
      (frame) => descendants(frame, 'chart').length > 0,
    )
    if (op.kind === 'remove') {
      const frame = chartFrames[op.chartIndex]
      if (!frame) return { changed: 0, reason: 'chart-missing' }
      frame.parentNode?.removeChild(frame)
      zip.file(slidePath, serializeXml(doc, xml))
      changed += 1
      continue
    }
    if (op.kind === 'type') {
      const frame = chartFrames[op.chartIndex]
      if (!frame) return { changed: 0, reason: 'chart-missing' }
      const chartEl = descendants(frame, 'chart')[0]
      const rid = chartEl?.getAttributeNS(R_NS, 'id') ?? chartEl?.getAttribute('r:id') ?? null
      if (!rid) return { changed: 0, reason: 'chart-missing' }
      const relsPath = slideRelsPathOf(slidePath)
      const relsDoc = parseXml((await zip.file(relsPath)?.async('string')) ?? '')
      if (!relsDoc) return { changed: 0, reason: 'chart-missing' }
      const rel = descendants(relsDoc.documentElement, 'Relationship').find(
        (item) => item.getAttribute('Id') === rid,
      )
      const target = rel?.getAttribute('Target')
      if (!target) return { changed: 0, reason: 'chart-missing' }
      const slideDir = slidePath.slice(0, slidePath.lastIndexOf('/'))
      const chartPath = resolvePartPath(slideDir, target)
      const chartEntry = zip.file(chartPath)
      if (!chartEntry) return { changed: 0, reason: 'chart-missing' }
      const chartXml = await chartEntry.async('string')
      const nextChart = patchPptxChartTypeXml(chartXml, op.chartType)
      if (!nextChart) return { changed: 0, reason: 'invalid-data' }
      if (nextChart !== chartXml) {
        zip.file(chartPath, nextChart)
        changed += 1
      }
      continue
    }
    const chartXml = buildPptxChartXml(op.data)
    if (!chartXml) return { changed: 0, reason: 'invalid-data' }
    const x = op.x ?? 914400
    const y = op.y ?? 914400
    const width = op.width ?? 5486400
    const height = op.height ?? 3200400
    if (![x, y, width, height].every((n) => Number.isFinite(n)) || width <= 0 || height <= 0) {
      return { changed: 0, reason: 'invalid-geometry' }
    }
    let maxChart = 0
    for (const name of Object.keys(zip.files)) {
      const match = /^ppt\/charts\/chart(\d+)\.xml$/.exec(name)
      if (match) maxChart = Math.max(maxChart, Number(match[1]))
    }
    const chartNo = maxChart + 1
    const chartPath = `ppt/charts/chart${chartNo}.xml`
    zip.file(chartPath, chartXml)
    const ctRaw = (await zip.file('[Content_Types].xml')?.async('string')) ?? ''
    if (ctRaw) {
      const ctDoc = parseXml(ctRaw)
      if (ctDoc) {
        const partName = `/${chartPath}`
        const exists = descendants(ctDoc.documentElement, 'Override').some(
          (item) => item.getAttribute('PartName') === partName,
        )
        if (!exists) {
          const override = ctDoc.createElementNS(
            'http://schemas.openxmlformats.org/package/2006/content-types',
            'Override',
          )
          override.setAttribute('PartName', partName)
          override.setAttribute(
            'ContentType',
            'application/vnd.openxmlformats-officedocument.drawingml.chart+xml',
          )
          ctDoc.documentElement.appendChild(override)
          zip.file('[Content_Types].xml', serializeXml(ctDoc, ctRaw))
        }
      }
    }
    const relsPath = slideRelsPathOf(slidePath)
    const relsFallback = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="${REL_NS}"/>`
    const relsRaw = (await zip.file(relsPath)?.async('string')) ?? relsFallback
    const relsDoc = parseXml(relsRaw)
    if (!relsDoc) return { changed: 0, reason: 'xml-failed' }
    let maxRid = 0
    const usedRids = new Set<string>()
    for (const rel of descendants(relsDoc.documentElement, 'Relationship')) {
      const id = rel.getAttribute('Id') ?? ''
      if (id) usedRids.add(id)
      const numeric = /^rId(\d+)$/.exec(id)
      if (numeric?.[1]) maxRid = Math.max(maxRid, Number(numeric[1]))
    }
    let nextRid = maxRid + 1
    while (usedRids.has(`rId${nextRid}`)) nextRid += 1
    const slideDir = slidePath.slice(0, slidePath.lastIndexOf('/'))
    const chartRel = relsDoc.createElementNS(REL_NS, 'Relationship')
    chartRel.setAttribute('Id', `rId${nextRid}`)
    chartRel.setAttribute('Type', `${R_NS}/chart`)
    chartRel.setAttribute('Target', relativePartTarget(slideDir, chartPath))
    relsDoc.documentElement.appendChild(chartRel)
    zip.file(relsPath, serializeXml(relsDoc, relsRaw))
    let maxId = 1
    for (const cNvPr of descendants(doc.documentElement, 'cNvPr')) {
      const numeric = Number.parseInt(cNvPr.getAttribute('id') ?? '', 10)
      if (Number.isFinite(numeric)) maxId = Math.max(maxId, numeric)
    }
    const frameId = maxId + 1
    const spTree = descendants(doc.documentElement, 'spTree')[0]
    if (!spTree) return { changed: 0, reason: 'slide-missing' }
    const frame = doc.createElementNS(P_NS, 'p:graphicFrame')
    const nv = doc.createElementNS(P_NS, 'p:nvGraphicFramePr')
    const cNvPr = doc.createElementNS(P_NS, 'p:cNvPr')
    cNvPr.setAttribute('id', String(frameId))
    cNvPr.setAttribute('name', `图表 ${chartNo}`)
    nv.appendChild(cNvPr)
    nv.appendChild(doc.createElementNS(P_NS, 'p:cNvGraphicFramePr'))
    nv.appendChild(doc.createElementNS(P_NS, 'p:nvPr'))
    frame.appendChild(nv)
    const xfrm = doc.createElementNS(P_NS, 'p:xfrm')
    const off = doc.createElementNS(A_NS, 'a:off')
    off.setAttribute('x', String(Math.round(x)))
    off.setAttribute('y', String(Math.round(y)))
    const ext = doc.createElementNS(A_NS, 'a:ext')
    ext.setAttribute('cx', String(Math.round(width)))
    ext.setAttribute('cy', String(Math.round(height)))
    xfrm.appendChild(off)
    xfrm.appendChild(ext)
    frame.appendChild(xfrm)
    const graphic = doc.createElementNS(A_NS, 'a:graphic')
    const graphicData = doc.createElementNS(A_NS, 'a:graphicData')
    graphicData.setAttribute('uri', 'http://schemas.openxmlformats.org/drawingml/2006/chart')
    const chart = doc.createElementNS(
      'http://schemas.openxmlformats.org/drawingml/2006/chart',
      'c:chart',
    )
    chart.setAttribute('xmlns:c', 'http://schemas.openxmlformats.org/drawingml/2006/chart')
    chart.setAttribute('xmlns:r', R_NS)
    chart.setAttribute('r:id', `rId${nextRid}`)
    graphicData.appendChild(chart)
    graphic.appendChild(graphicData)
    frame.appendChild(graphic)
    spTree.appendChild(frame)
    zip.file(slidePath, serializeXml(doc, xml))
    changed += 1
  }
  try {
    const bytes = await zip.generateAsync({
      type: 'uint8array',
      compression: 'DEFLATE',
      compressionOptions: { level: 6 },
    })
    return { bytes, changed }
  } catch {
    return { changed: 0, reason: 'zip-failed' }
  }
}

/**
 * 把文本框与表格单元格编辑写回 pptx：保留段落属性与首个 run 的字体样式，
 * 不重写图片/版式等其他包内容。传入 deck 时按幻灯片结构计划重建顺序，
 * 支持新增空白页、复制、删除与调整顺序。
 */
export async function patchPptxEdits(
  buffer: ArrayBuffer,
  edits: PptxContentEdits,
): Promise<PptxPatchResult> {
  const chartObjectOps = edits.chartObjectOps ?? []
  if (chartObjectOps.length > 0) {
    const objectResult = await applyPptxChartObjectOps(buffer, chartObjectOps)
    if (!objectResult.bytes) {
      return { changed: 0, reason: objectResult.reason ?? 'zip-failed' }
    }
    const rest = { ...edits, chartObjectOps: undefined }
    const hasRest =
      (rest.chartEdits?.length ?? 0) > 0 ||
      (rest.textEdits?.length ?? 0) > 0 ||
      (rest.cellEdits?.length ?? 0) > 0 ||
      (rest.cellStyleEdits?.length ?? 0) > 0 ||
      (rest.tableStructures?.length ?? 0) > 0 ||
      (rest.tableGeometry?.length ?? 0) > 0 ||
      (rest.tableMerges?.length ?? 0) > 0 ||
      (rest.slideAnimations?.length ?? 0) > 0 ||
      (rest.textAutoFitEdits?.length ?? 0) > 0 ||
      (rest.deck?.length ?? 0) > 0 ||
      Boolean(rest.slideSize)
    if (!hasRest || objectResult.changed === 0) {
      return { bytes: objectResult.bytes, changed: objectResult.changed }
    }
    const nextBuffer = objectResult.bytes.buffer.slice(
      objectResult.bytes.byteOffset,
      objectResult.bytes.byteOffset + objectResult.bytes.byteLength,
    ) as ArrayBuffer
    const next = await patchPptxEdits(nextBuffer, rest)
    if (!next.bytes) return next
    return { ...next, changed: objectResult.changed + next.changed }
  }
  const chartEdits = edits.chartEdits ?? []
  if (chartEdits.length > 0) {
    const chartResult = await patchPptxChartData(buffer, chartEdits)
    if (!chartResult.bytes) {
      return {
        changed: 0,
        reason: chartResult.reason === 'chart-missing' ? 'chart-missing' : 'chart-invalid',
      }
    }
    const rest = { ...edits, chartEdits: undefined }
    const hasRest =
      (rest.textEdits?.length ?? 0) > 0 ||
      (rest.cellEdits?.length ?? 0) > 0 ||
      (rest.cellStyleEdits?.length ?? 0) > 0 ||
      (rest.tableStructures?.length ?? 0) > 0 ||
      (rest.tableGeometry?.length ?? 0) > 0 ||
      (rest.tableMerges?.length ?? 0) > 0 ||
      (rest.slideAnimations?.length ?? 0) > 0 ||
      (rest.textAutoFitEdits?.length ?? 0) > 0 ||
      (rest.deck?.length ?? 0) > 0 ||
      Boolean(rest.slideSize)
    if (!hasRest || chartResult.changed === 0) {
      return { bytes: chartResult.bytes, changed: chartResult.changed }
    }
    const nextBuffer = chartResult.bytes.buffer.slice(
      chartResult.bytes.byteOffset,
      chartResult.bytes.byteOffset + chartResult.bytes.byteLength,
    ) as ArrayBuffer
    const next = await patchPptxEdits(nextBuffer, rest)
    if (!next.bytes) return next
    return { ...next, changed: chartResult.changed + next.changed }
  }
  if (edits.deck) {
    let originalDeck: PptxVisualDeck
    try {
      originalDeck = await parsePptxVisual(buffer)
    } catch {
      return { changed: 0, reason: 'zip-failed' }
    }
    if (originalDeck.slides.length === 0) return { changed: 0, reason: 'no-slides' }
    let JSZipCtor: typeof JSZip
    try {
      JSZipCtor = await loadZip()
    } catch {
      return { changed: 0, reason: 'zip-failed' }
    }
    let zip: JSZip
    try {
      zip = await JSZipCtor.loadAsync(buffer)
    } catch {
      return { changed: 0, reason: 'zip-failed' }
    }
    return patchPptxDeck(zip, edits.deck, originalDeck, edits.slideSize)
  }
  const textEdits = edits.textEdits ?? []
  const cellEdits = edits.cellEdits ?? []
  const cellStyleEdits = edits.cellStyleEdits ?? []
  const tableStructures = edits.tableStructures ?? []
  const tableGeometry = edits.tableGeometry ?? []
  const slideAnimations = edits.slideAnimations ?? []
  const textAutoFitEdits = edits.textAutoFitEdits ?? []
  const structureOpCount = tableStructures.reduce((sum, item) => sum + item.ops.length, 0)
  const totalEdits =
    textEdits.length +
    cellEdits.length +
    cellStyleEdits.length +
    structureOpCount +
    tableGeometry.length +
    slideAnimations.length +
    textAutoFitEdits.length
  if (totalEdits === 0 && !edits.slideSize) {
    return { bytes: new Uint8Array(buffer), changed: 0 }
  }
  let deck
  try {
    deck = await parsePptxVisual(buffer)
  } catch {
    return { changed: 0, reason: 'zip-failed' }
  }
  if (deck.slides.length === 0) return { changed: 0, reason: 'no-slides' }

  let JSZipCtor: typeof JSZip
  try {
    JSZipCtor = await loadZip()
  } catch {
    return { changed: 0, reason: 'zip-failed' }
  }
  let zip: JSZip
  try {
    zip = await JSZipCtor.loadAsync(buffer)
  } catch {
    return { changed: 0, reason: 'zip-failed' }
  }

  if (totalEdits === 0 && edits.slideSize) {
    return patchPptxDeck(
      zip,
      deck.slides.map((slide) => ({ kind: 'keep' as const, sourceIndex: slide.index })),
      deck,
      edits.slideSize,
    )
  }
  const slidesByIndex = new Map(deck.slides.map((slide) => [slide.index, slide]))
  const textBySlide = new Map<number, PptxTextEdit[]>()
  for (const edit of textEdits) {
    const list = textBySlide.get(edit.slideIndex) ?? []
    list.push(edit)
    textBySlide.set(edit.slideIndex, list)
  }
  const cellBySlide = new Map<number, PptxTableCellEdit[]>()
  for (const edit of cellEdits) {
    const list = cellBySlide.get(edit.slideIndex) ?? []
    list.push(edit)
    cellBySlide.set(edit.slideIndex, list)
  }
  const cellStyleBySlide = new Map<number, PptxTableCellStyleEdit[]>()
  for (const edit of cellStyleEdits) {
    const list = cellStyleBySlide.get(edit.slideIndex) ?? []
    list.push(edit)
    cellStyleBySlide.set(edit.slideIndex, list)
  }
  const tableStructureBySlide = new Map<number, PptxTableStructureEdit[]>()
  for (const edit of tableStructures) {
    if (edit.slideIndex === undefined) continue
    const list = tableStructureBySlide.get(edit.slideIndex) ?? []
    list.push(edit as PptxTableStructureEdit)
    tableStructureBySlide.set(edit.slideIndex, list)
  }
  const tableGeometryBySlide = new Map<number, PptxTableGeometryEdit[]>()
  for (const edit of tableGeometry) {
    if (edit.slideIndex === undefined) continue
    const list = tableGeometryBySlide.get(edit.slideIndex) ?? []
    list.push(edit as PptxTableGeometryEdit)
    tableGeometryBySlide.set(edit.slideIndex, list)
  }
  const animationsBySlide = new Map<number, readonly PptxTimelineEditItem[]>()
  for (const edit of slideAnimations) {
    animationsBySlide.set(edit.slideIndex, edit.animations)
  }
  const autoFitBySlide = new Map<number, PptxTextAutoFitChange[]>()
  for (const edit of textAutoFitEdits) {
    const list = autoFitBySlide.get(edit.slideIndex) ?? []
    list.push({ sourceIndex: edit.sourceIndex, autoFit: edit.autoFit })
    autoFitBySlide.set(edit.slideIndex, list)
  }
  const slideIndexes = new Set<number>([
    ...textBySlide.keys(),
    ...cellBySlide.keys(),
    ...cellStyleBySlide.keys(),
    ...tableStructureBySlide.keys(),
    ...tableGeometryBySlide.keys(),
    ...animationsBySlide.keys(),
    ...autoFitBySlide.keys(),
  ])

  if (
    textEdits.some((edit) => edit.hyperlink !== undefined) ||
    tableGeometry.some((edit) => edit.hyperlink !== undefined)
  ) {
    const deckSlides: PptxDeckSlide[] = deck.slides.map((slide) => ({
      kind: 'keep',
      sourceIndex: slide.index,
      textEdits: textBySlide.get(slide.index),
      cellEdits: cellBySlide.get(slide.index),
      cellStyleEdits: cellStyleBySlide.get(slide.index),
      tableStructures: tableStructureBySlide.get(slide.index),
      tableGeometry: tableGeometryBySlide.get(slide.index),
      ...(animationsBySlide.has(slide.index)
        ? { animations: animationsBySlide.get(slide.index)! }
        : {}),
      ...(autoFitBySlide.has(slide.index)
        ? { textAutoFitEdits: autoFitBySlide.get(slide.index)! }
        : {}),
    }))
    return patchPptxDeck(zip, deckSlides, deck, edits.slideSize)
  }

  const dirtyPaths = new Set<string>()
  for (const slideIndex of slideIndexes) {
    const slide = slidesByIndex.get(slideIndex)
    if (!slide?.slidePath) return { changed: 0, reason: 'slide-missing' }
    const entry = zip.file(slide.slidePath)
    if (!entry) return { changed: 0, reason: 'slide-missing' }
    const xml = await entry.async('string')
    const doc = parseXml(xml)
    if (!doc) return { changed: 0, reason: 'xml-failed' }

    const slideTextEdits = textBySlide.get(slideIndex) ?? []
    if (slideTextEdits.length > 0) {
      const spElements = descendants(doc.documentElement, 'sp')
      for (const edit of slideTextEdits) {
        const sp = spElements[edit.sourceIndex]
        if (!sp) return { changed: 0, reason: 'shape-missing' }
        const txBody = directChildren(sp, 'txBody')[0]
        if (!txBody) return { changed: 0, reason: 'xml-failed' }
        rewriteParagraphTexts(doc, txBody, edit.text)
        if (edit.style) applyTextStyle(doc, txBody, edit.style)
      }
    }

    const frames = descendants(doc.documentElement, 'graphicFrame')
    const slideStructures = tableStructureBySlide.get(slideIndex) ?? []
    if (slideStructures.length > 0) {
      const structureError = applyTableStructures(doc, frames, slideStructures)
      if (structureError) return { changed: 0, reason: structureError }
    }
    const slideGeometry = tableGeometryBySlide.get(slideIndex) ?? []
    if (slideGeometry.length > 0) {
      const geometryError = applyTableGeometryEdits(doc, frames, slideGeometry)
      if (geometryError) return { changed: 0, reason: geometryError }
    }
    const slideCellEdits = cellBySlide.get(slideIndex) ?? []
    if (slideCellEdits.length > 0) {
      for (const edit of slideCellEdits) {
        const frame = frames[edit.sourceIndex]
        if (!frame) return { changed: 0, reason: 'table-missing' }
        const table = descendants(frame, 'tbl')[0]
        if (!table) return { changed: 0, reason: 'table-missing' }
        const tr = directChildren(table, 'tr')[edit.row]
        if (!tr) return { changed: 0, reason: 'cell-missing' }
        const tc = directChildren(tr, 'tc')[edit.col]
        if (!tc) return { changed: 0, reason: 'cell-missing' }
        const txBody = directChildren(tc, 'txBody')[0]
        if (!txBody) return { changed: 0, reason: 'cell-missing' }
        rewriteParagraphTexts(doc, txBody, edit.text)
      }
    }
    const slideCellStyles = cellStyleBySlide.get(slideIndex) ?? []
    if (slideCellStyles.length > 0) {
      const styleError = applyTableCellStyleEdits(doc, frames, slideCellStyles)
      if (styleError) return { changed: 0, reason: styleError }
    }
    if (animationsBySlide.has(slideIndex)) {
      const animationError = applySlideAnimations(doc, animationsBySlide.get(slideIndex))
      if (animationError) return { changed: 0, reason: animationError }
    }
    if (autoFitBySlide.has(slideIndex)) {
      const autoFitError = applySlideTextAutoFitEdits(
        doc,
        descendants(doc.documentElement, 'sp'),
        autoFitBySlide.get(slideIndex),
      )
      if (autoFitError) return { changed: 0, reason: autoFitError }
    }

    zip.file(slide.slidePath, serializeXml(doc, xml))
    dirtyPaths.add(slide.slidePath)
  }

  if (dirtyPaths.size === 0) return { changed: 0, reason: 'slide-missing' }
  try {
    const bytes = await zip.generateAsync({
      type: 'uint8array',
      compression: 'DEFLATE',
      compressionOptions: { level: 6 },
    })
    return { bytes, changed: totalEdits }
  } catch {
    return { changed: 0, reason: 'zip-failed' }
  }
}

/** 仅写回文本框文本的兼容入口，复用同一份写回实现。 */
export async function patchPptxText(
  buffer: ArrayBuffer,
  edits: readonly PptxTextEdit[],
): Promise<PptxPatchResult> {
  return patchPptxEdits(buffer, { textEdits: edits })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
