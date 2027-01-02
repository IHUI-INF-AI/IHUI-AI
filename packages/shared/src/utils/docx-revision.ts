// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// @font-doc — Word 原格式写回按文档原始字体/字号保真，不套界面字号档
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * DOCX 段落级写回(2026-11-28 立,AI 修订稿的「原格式落地」)。
 *
 * 目标:用户接受若干行修订后,导出的不是一个另存的 Markdown,而是**原 Word 文件本身**:
 * 样式、编号、页眉页脚、表格结构都保留,只把被接受的段落文字换掉。
 *
 * 做法:docx 本质是 zip + `word/document.xml`。按 `<w:p>` 节点顺序取出段落,
 * 与正文提取(mammoth raw text)的非空行做 1:1 校验;任何一处对不上就**放弃写回**,
 * 由调用方降级 Markdown —— 宁可少一个格式,不能把文章错位写进别人的合同。
 *
 * 文本框(`w:txbxContent`)内容按原样保留；正文与表格仍可编辑写回。
 */

import { escapeHtml } from './escape-html'
import { decodeHtmlEntities } from './html-entities'
import type JSZip from 'jszip'
import { computeHunkDiff } from './hunk-diff'
import { markDocxParagraphDeleted, markDocxParagraphInserted } from './docx-track-changes'
import {
  OFFICE_IMAGE_REL_TYPE,
  parseOfficeImageDataUrl,
  type ParsedOfficeImage,
} from './office-image'

export type DocxPatchReason =
  | 'not-docx'
  | 'no-document'
  | 'zip-failed'
  | 'textbox-unsupported'
  | 'layout-mismatch'
  | 'empty-document'
  | 'image-invalid'
  | 'image-missing'
  | 'table-invalid'
  | 'table-missing'
  | 'xml-failed'

interface DocxPatchResult {
  bytes: Uint8Array | null
  reason?: DocxPatchReason
  /** 改写文字的段落数 */
  replacedParagraphs?: number
  /** 新增段落数 */
  insertedParagraphs?: number
  /** 删除段落数 */
  deletedParagraphs?: number
  /** 改写、替换、删除或新增的图片操作数 */
  changedImages?: number
  /** 改写、增删行/列或调整结构的表格数 */
  changedTables?: number
  /** 是否改写了页面设置或页眉页脚 */
  changedPageLayout?: boolean
  /** 改写对齐方式的段落数 */
  changedParagraphs?: number
}

/** 正文段落对齐方式；`left` 表示默认左对齐（不写 w:jc）。 */
export type DocxParagraphAlign = 'left' | 'center' | 'right' | 'justify'

export interface DocxParagraphAlignEdit {
  /** 非空段落在文档中的顺序号（与 extractDocxEditorSeed().paragraphs 对齐） */
  readonly paragraphIndex: number
  /** 目标对齐；传 null 表示清除 w:jc 回到默认左对齐 */
  readonly align: DocxParagraphAlign | null
}

/** 整段文字格式开关：加粗 / 斜体 / 下划线。 */
export interface DocxParagraphMarks {
  readonly bold: boolean
  readonly italic: boolean
  readonly underline: boolean
}

export interface DocxParagraphMarkEdit {
  /** 非空段落在文档中的顺序号（与 extractDocxEditorSeed().paragraphs 对齐） */
  readonly paragraphIndex: number
  readonly bold?: boolean
  readonly italic?: boolean
  readonly underline?: boolean
}

/** 整段文字的字号、颜色与字体摘要（取段落内第一个文字 run 的显式设置）。 */
export interface DocxParagraphTextStyle {
  /** 字号（磅）。 */
  readonly fontSize?: number
  /** 文字颜色 RGB 十六进制（不含 #，如 "FF0000"）。 */
  readonly color?: string
  /** 字体名称（如 宋体 / 微软雅黑 / Arial）。 */
  readonly fontFamily?: string
}

export interface DocxParagraphTextStyleEdit {
  /** 非空段落在文档中的顺序号（与 extractDocxEditorSeed().paragraphs 对齐） */
  readonly paragraphIndex: number
  /** 字号（磅）；传 null 表示清除显式字号 */
  readonly fontSize?: number | null
  /** 颜色 RGB 十六进制；传 null 表示清除显式颜色 */
  readonly color?: string | null
  /** 字体名称；传 null 表示清除显式字体 */
  readonly fontFamily?: string | null
}

export type DocxTableCellAlign = 'left' | 'center' | 'right'
export type DocxTableCellVertical = 'top' | 'center' | 'bottom'

export interface DocxTableCellBorders {
  readonly top: boolean
  readonly right: boolean
  readonly bottom: boolean
  readonly left: boolean
}

export interface DocxTableCellStyle {
  readonly align?: DocxTableCellAlign
  readonly bold?: boolean
  /** 单元格内文字是否斜体。 */
  readonly italic?: boolean
  /** 单元格内文字是否加下划线。 */
  readonly underline?: boolean
  /** 单元格内文字是否加删除线。 */
  readonly strike?: boolean
  /** 单元格内文字字号（磅，步进 0.5）；null 表示清除显式字号。 */
  readonly fontSize?: number | null
  /** 单元格内文字颜色（六位十六进制）；null 表示清除显式颜色。 */
  readonly color?: string | null
  /** 六位十六进制底纹色；null 表示清除底纹，undefined 表示不改动。 */
  readonly shade?: string | null
  /** 单元格垂直对齐；null 表示清除，undefined 表示不改动。 */
  readonly vertical?: DocxTableCellVertical | null
  /** 单元格四边边框；null 表示清除单元格级边框，undefined 表示不改动。 */
  readonly borders?: DocxTableCellBorders | null
}

export type DocxTableAlign = 'left' | 'center' | 'right'

export interface DocxTableBorders {
  readonly top: boolean
  readonly right: boolean
  readonly bottom: boolean
  readonly left: boolean
  readonly insideH: boolean
  readonly insideV: boolean
}

export interface DocxTableMerge {
  readonly row: number
  readonly col: number
  readonly rowSpan: number
  readonly colSpan: number
}

export interface DocxEditableTable {
  /** 在 document.xml 全部顶层 `<w:tbl>` 中的顺序号。 */
  readonly sourceIndex: number
  readonly rowCount: number
  readonly colCount: number
  /** 按行、列排列的单元格文本；已按最大列数补齐为矩形。 */
  readonly rows: readonly (readonly string[])[]
  /** 按行、列排列的单元格格式；无显式格式的单元格为 null。 */
  readonly cellStyles: readonly (readonly (DocxTableCellStyle | null)[])[]
  /** 各列宽度（单位：缇，1 厘米约 567 缇）。 */
  readonly colWidths: readonly (number | null)[]
  /** 各行固定最小高度（单位：缇）；null 表示跟随内容自动高度。 */
  readonly rowHeights: readonly (number | null)[]
  /** 整表对齐方式；null 表示使用表格默认对齐。 */
  readonly tableAlign: DocxTableAlign | null
  /** 首行是否在跨页时重复作为标题行。 */
  readonly repeatHeader: boolean
  /** 表格四边统一单元格内边距（单位：缇）；null 表示使用表格默认值。 */
  readonly cellPadding: number | null
  /** 整表边框设置；null 表示不显式覆盖表格边框。 */
  readonly tableBorders: DocxTableBorders | null
  /** 合并单元格区域；锚点位于左上角，被覆盖的单元格在 rows 中为空字符串。 */
  readonly merges: readonly DocxTableMerge[]
}

export interface DocxTableEdit {
  /** 要改写的那张表（sourceIndex），rows 为保存后的完整表格内容。 */
  readonly tableIndex: number
  readonly rows: readonly (readonly string[])[]
  /** 每行来自原表的行号；null 表示新增行。不传时按原表顺序映射，兼容旧调用。 */
  readonly rowOrigins?: readonly (number | null)[]
  /** 每列来自原表的列号；null 表示新增列。不传时按原表顺序映射，兼容旧调用。 */
  readonly colOrigins?: readonly (number | null)[]
  /** 按保存后的行、列位置给出的单元格格式；不传时保留原单元格已有格式。 */
  readonly cellStyles?: readonly (readonly (DocxTableCellStyle | null | undefined)[] | undefined)[]
  /** 按保存后的列位置给出列宽（单位：缇）；不传时沿用原列宽，null 表示使用回退列宽。 */
  readonly colWidths?: readonly (number | null)[]
  /** 按保存后的行位置给出行高（单位：缇）；不传时保留原行高，null 清除行高。 */
  readonly rowHeights?: readonly (number | null)[]
  /** 整表对齐方式；null 表示清除，undefined 表示不改动。 */
  readonly tableAlign?: DocxTableAlign | null
  /** 首行是否跨页重复作为标题行；不传时保留原设置。 */
  readonly repeatHeader?: boolean
  /** 表格四边统一单元格内边距（单位：缇）；null 表示清除自定义边距，undefined 表示不改动。 */
  readonly cellPadding?: number | null
  /** 整表边框；null 表示清除表格级边框覆盖，undefined 表示不改动。 */
  readonly tableBorders?: DocxTableBorders | null
  /** 合并单元格区域；不传时按原表保留合并且不新增合并。 */
  readonly merges?: readonly DocxTableMerge[]
}

export interface DocxTablePatch {
  readonly tables?: readonly DocxTableEdit[]
  /** 在文档正文末尾追加一张空白表格（1–200 行、1–100 列），与 tables 编辑可同时使用。 */
  readonly appendTable?: { readonly rows: number; readonly cols: number }
}

function buildBlankDocxTableXml(rows: number, cols: number): string {
  const grid = Array.from({ length: cols }, () => '<w:gridCol w:w="2400"/>').join('')
  const cell =
    '<w:tc><w:tcPr><w:tcW w:w="2400" w:type="dxa"/></w:tcPr><w:p><w:r><w:t xml:space="preserve"></w:t></w:r></w:p></w:tc>'
  const body = Array.from({ length: rows }, () => `<w:tr>${cell.repeat(cols)}</w:tr>`).join('')
  return (
    '<w:tbl><w:tblPr><w:tblW w:w="0" w:type="auto"/><w:tblBorders>' +
    '<w:top w:val="single" w:sz="4" w:space="0" w:color="auto"/>' +
    '<w:left w:val="single" w:sz="4" w:space="0" w:color="auto"/>' +
    '<w:bottom w:val="single" w:sz="4" w:space="0" w:color="auto"/>' +
    '<w:right w:val="single" w:sz="4" w:space="0" w:color="auto"/>' +
    '<w:insideH w:val="single" w:sz="4" w:space="0" w:color="auto"/>' +
    '<w:insideV w:val="single" w:sz="4" w:space="0" w:color="auto"/>' +
    `</w:tblBorders></w:tblPr><w:tblGrid>${grid}</w:tblGrid>${body}</w:tbl><w:p/>`
  )
}

/** 图片四边裁剪比例，取值 0–1（相对原图）。 */
export interface DocxImageCrop {
  readonly left: number
  readonly top: number
  readonly right: number
  readonly bottom: number
}

/** 图片文字环绕方式：嵌入、四周、紧密、上下、衬于文字下方、浮于文字上方。 */
export type DocxImageWrap = 'inline' | 'square' | 'tight' | 'topBottom' | 'behind' | 'inFront'

export interface DocxEditableImage {
  /** 在 document.xml 全部 `<w:drawing>` 中的顺序号。 */
  readonly sourceIndex: number
  readonly name: string
  /** data URL（PNG / JPEG / GIF）。 */
  readonly src: string
  readonly widthCm: number
  readonly heightCm: number
  readonly rotation: number
  readonly crop: DocxImageCrop
  readonly wrap: DocxImageWrap
}

export interface DocxImageEdit {
  readonly sourceIndex: number
  readonly dataUrl: string
}

export interface DocxImageSizeEdit {
  readonly sourceIndex: number
  readonly widthCm?: number
  readonly heightCm?: number
  readonly rotation?: number
  readonly crop?: DocxImageCrop
  readonly wrap?: DocxImageWrap
}

export interface DocxNewImage {
  readonly name?: string
  readonly dataUrl: string
  readonly widthCm?: number
  readonly heightCm?: number
  readonly rotation?: number
  readonly crop?: DocxImageCrop
  readonly wrap?: DocxImageWrap
}

export interface DocxImagePatch {
  readonly imageEdits?: readonly DocxImageEdit[]
  readonly imageSizeEdits?: readonly DocxImageSizeEdit[]
  readonly deletedImageSources?: readonly number[]
  readonly addedImages?: readonly DocxNewImage[]
}

export type DocxPaperSize = 'A4' | 'A3' | 'Letter'
export type DocxPageOrientation = 'portrait' | 'landscape'
export type DocxPageMargin = 'narrow' | 'normal' | 'wide'
export type DocxPageColumns = 1 | 2 | 3

export type DocxPageBorderStyle = 'single' | 'double' | 'dashed' | 'dotted'

export interface DocxPageBorders {
  readonly top: boolean
  readonly right: boolean
  readonly bottom: boolean
  readonly left: boolean
  readonly style: DocxPageBorderStyle
  /** 边框粗细，单位：八分之一磅（Word 的 w:sz 取值）。 */
  readonly size: number
  readonly color: string
}

export interface DocxPageMargins {
  readonly top: number
  readonly right: number
  readonly bottom: number
  readonly left: number
}

/** 页码编号格式，对应 Word 的 w:fmt。 */
export type DocxPageNumberFormat =
  'decimal' | 'upperRoman' | 'lowerRoman' | 'upperLetter' | 'lowerLetter'

const DOCX_PAGE_NUMBER_FORMATS: readonly DocxPageNumberFormat[] = [
  'decimal',
  'upperRoman',
  'lowerRoman',
  'upperLetter',
  'lowerLetter',
]

/** 页面垂直对齐方式，对应 Word 的 w:vAlign。 */
export type DocxVerticalAlignment = 'top' | 'center' | 'bottom' | 'both'

const DOCX_VERTICAL_ALIGNMENTS: readonly DocxVerticalAlignment[] = [
  'top',
  'center',
  'bottom',
  'both',
]

/** 行号重新编号方式，对应 Word 的 w:lnNumType w:restart。 */
export type DocxLineNumberRestart = 'continuous' | 'newPage' | 'newSection'

const DOCX_LINE_NUMBER_RESTARTS: readonly DocxLineNumberRestart[] = [
  'continuous',
  'newPage',
  'newSection',
]

/** 行号设置；null 表示不显示行号。 */
export interface DocxLineNumbering {
  readonly restart: DocxLineNumberRestart
  readonly countBy: number
  readonly start: number
}

/** 页眉页脚片段字符级格式；未传的格式沿用段落默认样式。 */
export interface DocxHeaderFooterRun {
  readonly text: string
  readonly bold?: boolean
  readonly italic?: boolean
  readonly underline?: boolean
  /** 字号（磅，0.5-72，可带半磅）。 */
  readonly fontSize?: number
  /** 文字颜色（六位十六进制）；不传表示沿用默认颜色。 */
  readonly color?: string
}

/** 页眉页脚段落对齐方式。 */
export type DocxHeaderFooterAlignment = 'left' | 'center' | 'right'

/** 页眉页脚中的一个段落（段落级对齐 + 若干富格式片段）。 */
export interface DocxHeaderFooterParagraph {
  readonly runs: readonly DocxHeaderFooterRun[]
  /** 不传表示沿用原段落默认对齐（新建时居中）。 */
  readonly alignment?: DocxHeaderFooterAlignment
}

/** 节级页眉页脚槽位引用类型。 */
export type DocxHeaderFooterSlotType = 'default' | 'first' | 'even'

/** 单节页眉页脚（已解析链接前节的生效内容）。 */
export interface DocxSectionHeaderFooter {
  /** 节序号（从 0 开始，按文档中出现顺序）。 */
  readonly index: number
  /** 本节各槽位未声明引用、沿用前一节（链接前节）；第一节无前节时恒为 false。 */
  readonly linkedToPrevious: Readonly<
    Record<
      'header' | 'footer' | 'firstHeader' | 'firstFooter' | 'evenHeader' | 'evenFooter',
      boolean
    >
  >
  readonly header: readonly DocxHeaderFooterParagraph[]
  readonly footer: readonly DocxHeaderFooterParagraph[]
  readonly firstHeader: readonly DocxHeaderFooterParagraph[]
  readonly firstFooter: readonly DocxHeaderFooterParagraph[]
  readonly evenHeader: readonly DocxHeaderFooterParagraph[]
  readonly evenFooter: readonly DocxHeaderFooterParagraph[]
  /** 生效页脚是否带自动页码域。 */
  readonly pageNumber: boolean
  /** 生效页眉的斜向文字水印。 */
  readonly watermark: string
}

/** 按节页眉页脚补丁：传数组表示写入本节独立内容，传 null 表示删除本节引用（链接前节）。 */
export interface DocxSectionHeaderFooterPatch {
  readonly sectionIndex: number
  readonly header?: readonly DocxHeaderFooterParagraph[] | null
  readonly footer?: readonly DocxHeaderFooterParagraph[] | null
  readonly firstHeader?: readonly DocxHeaderFooterParagraph[] | null
  readonly firstFooter?: readonly DocxHeaderFooterParagraph[] | null
  readonly evenHeader?: readonly DocxHeaderFooterParagraph[] | null
  readonly evenFooter?: readonly DocxHeaderFooterParagraph[] | null
}

/** 文档页面设置与页眉页脚；custom 表示保留原文档自定义值。 */
export interface DocxPageLayout {
  readonly paper: DocxPaperSize | 'custom'
  readonly orientation: DocxPageOrientation
  readonly margin: DocxPageMargin | 'custom'
  /** 当前页边距（单位：缇），用于自定义页边距回显。 */
  readonly margins: DocxPageMargins
  /** 文档页面背景色（六位十六进制）；null 表示无背景色。 */
  readonly backgroundColor: string | null
  /** 页面边框；null 表示无页面边框。 */
  readonly pageBorders: DocxPageBorders | null
  readonly header: string
  readonly footer: string
  /** 页脚是否追加自动页码域。 */
  readonly pageNumber: boolean
  /** 页码编号格式；默认阿拉伯数字。 */
  readonly pageNumberFormat: DocxPageNumberFormat
  /** 起始页码；null 表示沿用文档默认。 */
  readonly pageNumberStart: number | null
  /** 首页是否使用独立的页眉页脚。 */
  readonly differentFirstPage: boolean
  /** 首页页眉文字。 */
  readonly firstHeader: string
  /** 首页页脚文字。 */
  readonly firstFooter: string
  /** 奇偶页是否使用不同页眉页脚。 */
  readonly differentOddEvenPages: boolean
  /** 偶数页页眉文字。 */
  readonly evenHeader: string
  /** 偶数页页脚文字。 */
  readonly evenFooter: string
  /** 页面垂直对齐方式。 */
  readonly verticalAlignment: DocxVerticalAlignment
  /** 是否启用对称页边距（奇偶页内外侧边距互换）。 */
  readonly mirrorMargins: boolean
  /** 装订线宽度（单位：缇）。 */
  readonly gutter: number
  /** 页眉距页面边界距离（单位：缇）。 */
  readonly headerDistance: number
  /** 页脚距页面边界距离（单位：缇）。 */
  readonly footerDistance: number
  /** 行号设置；null 表示不显示行号。 */
  readonly lineNumbering: DocxLineNumbering | null
  /** 页眉居中斜向文字水印；空字符串表示无水印。 */
  readonly watermark: string
  /** 正文分栏数；默认单栏。 */
  readonly columns: DocxPageColumns
  /** 全部节的页眉页脚（含链接前节语义与段落/字符级富格式）。 */
  readonly sections: readonly DocxSectionHeaderFooter[]
}

/** 页面设置补丁；未传的字段保持原文档不变。页眉/页脚传空字符串表示移除。 */
export interface DocxPageLayoutPatch {
  readonly paper?: DocxPaperSize
  readonly orientation?: DocxPageOrientation
  readonly margin?: DocxPageMargin
  /** 自定义页边距（单位：缇）；传入时优先于 margin 预设。 */
  readonly margins?: DocxPageMargins
  /** 页面背景色（六位十六进制）；null 表示移除背景色。 */
  readonly backgroundColor?: string | null
  /** 页面边框；null 表示移除页面边框。 */
  readonly pageBorders?: DocxPageBorders | null
  readonly header?: string
  readonly footer?: string
  readonly pageNumber?: boolean
  /** 页码编号格式；默认阿拉伯数字。 */
  readonly pageNumberFormat?: DocxPageNumberFormat
  /** 起始页码；传 null 恢复默认。 */
  readonly pageNumberStart?: number | null
  /** 首页是否使用独立的页眉页脚。 */
  readonly differentFirstPage?: boolean
  /** 首页页眉文字；空字符串表示留空。 */
  readonly firstHeader?: string
  /** 首页页脚文字；空字符串表示留空。 */
  readonly firstFooter?: string
  /** 奇偶页是否使用不同页眉页脚。 */
  readonly differentOddEvenPages?: boolean
  /** 偶数页页眉文字；空字符串表示留空。 */
  readonly evenHeader?: string
  /** 偶数页页脚文字；空字符串表示留空。 */
  readonly evenFooter?: string
  /** 页面垂直对齐方式。 */
  readonly verticalAlignment?: DocxVerticalAlignment
  /** 是否启用对称页边距。 */
  readonly mirrorMargins?: boolean
  /** 装订线宽度（单位：缇）。 */
  readonly gutter?: number
  /** 页眉距页面边界距离（单位：缇）。 */
  readonly headerDistance?: number
  /** 页脚距页面边界距离（单位：缇）。 */
  readonly footerDistance?: number
  /** 行号设置；null 表示关闭行号。 */
  readonly lineNumbering?: DocxLineNumbering | null
  /** 目标节的序号（从 0 开始）；不传时作用于最后一节。 */
  readonly sectionIndex?: number
  /** 在第 N 个非空正文段落（从 1 开始）后插入下一页分节符；段落位于表格内时拒绝写入。 */
  readonly sectionBreakAfterParagraph?: number
  readonly watermark?: string
  readonly columns?: DocxPageColumns
  /** 按节修改页眉页脚（富格式）；只传需要改的节，未传的节保持原样。 */
  readonly sectionHeadersFooters?: readonly DocxSectionHeaderFooterPatch[]
}

interface ParagraphNode {
  /** 在 document.xml 中的起止下标(半开) */
  start: number
  end: number
  xml: string
  text: string
}

/** 匹配 `<w:p ...>...</w:p>` 与自闭合 `<w:p/>`;文本框已提前排除,不存在嵌套段落。 */
const PARAGRAPH_RE = /<w:p(?:\s+[^>]*)?(?:\/>|>[\s\S]*?<\/w:p>)/g

/** 定位文档中的文本框内容区域；偏移与原文一致，便于屏蔽后仍按原位置切分段落。 */
function docxTextboxRegions(xml: string): XmlRegion[] {
  const tokenRe = /<(\/?)(w:txbxContent)\b[^>]*?(\/?)>/g
  const regions: XmlRegion[] = []
  let depth = 0
  let start = -1
  let match: RegExpExecArray | null
  while ((match = tokenRe.exec(xml)) !== null) {
    const closing = match[1] === '/'
    const selfClosing = match[3] === '/'
    if (closing) {
      depth = Math.max(0, depth - 1)
      if (depth === 0 && start >= 0) {
        regions.push({ start, end: match.index + match[0].length })
        start = -1
      }
    } else if (!selfClosing) {
      if (depth === 0) start = match.index
      depth += 1
    }
  }
  return regions
}

/** 用等长空白替换文本框内容，保留所有标签偏移；用于让段落/表格切分跳过文本框内部节点。 */
function maskDocxTextboxes(xml: string): string {
  const regions = docxTextboxRegions(xml)
  if (regions.length === 0) return xml
  let out = ''
  let cursor = 0
  for (const region of regions) {
    out += `${xml.slice(cursor, region.start)}${' '.repeat(region.end - region.start)}`
    cursor = region.end
  }
  return out + xml.slice(cursor)
}

function mapDocxOutsideTextboxes(xml: string, fn: (chunk: string) => string): string {
  const regions = docxTextboxRegions(xml)
  if (regions.length === 0) return fn(xml)
  let out = ''
  let cursor = 0
  for (const region of regions) {
    out += fn(xml.slice(cursor, region.start)) + xml.slice(region.start, region.end)
    cursor = region.end
  }
  return out + fn(xml.slice(cursor))
}

function findDocxOutsideTextboxMatch(
  xml: string,
  pattern: RegExp,
): { readonly start: number; readonly end: number; readonly xml: string } | null {
  const regions = docxTextboxRegions(xml)
  const search = (segment: string, offset: number) => {
    const match = pattern.exec(segment)
    if (!match) return null
    return {
      start: offset + match.index,
      end: offset + match.index + match[0].length,
      xml: match[0],
    }
  }
  if (regions.length === 0) return search(xml, 0)
  let cursor = 0
  for (const region of regions) {
    const found = search(xml.slice(cursor, region.start), cursor)
    if (found) return found
    cursor = region.end
  }
  return search(xml.slice(cursor), cursor)
}

const TEXT_TOKEN_RE =
  /<w:t(?:\s+[^>]*)?>([\s\S]*?)<\/w:t>|<w:tab(?:\s+[^>]*)?\/>|<w:br(?:\s+[^>]*)?\/>/g

function paragraphText(xml: string): string {
  const parts: string[] = []
  TEXT_TOKEN_RE.lastIndex = 0
  let match: RegExpExecArray | null
  while ((match = TEXT_TOKEN_RE.exec(xml)) !== null) {
    if (match[1] !== undefined) parts.push(decodeHtmlEntities(match[1]))
    else if (match[0].startsWith('<w:tab')) parts.push('\t')
    else parts.push('\n')
  }
  return parts.join('')
}

function parseParagraphs(xml: string): ParagraphNode[] {
  const nodes: ParagraphNode[] = []
  const masked = maskDocxTextboxes(xml)
  PARAGRAPH_RE.lastIndex = 0
  let match: RegExpExecArray | null
  while ((match = PARAGRAPH_RE.exec(masked)) !== null) {
    const start = match.index
    const end = start + match[0].length
    const value = xml.slice(start, end)
    nodes.push({
      start,
      end,
      xml: value,
      text: paragraphText(match[0]),
    })
  }
  return nodes
}

/** 正文提取按“非空行”对齐 docx 的“非空段落”;空段落只可能是排版空行,不参与修订映射。 */
function nonEmptyLines(text: string): string[] {
  return text
    .replace(/\r\n?/g, '\n')
    .split('\n')
    .filter((line) => line.trim().length > 0)
}

/**
 * 把一段文字写进段落 XML:保留 `<w:pPr>` 与首个 run 的 `<w:rPr>`,
 * 其余 `<w:t>` 清空(不删 run,避免把批注/书签等附属节点一起丢掉)。
 */
function setParagraphText(xml: string, text: string): string | null {
  const textRe = /<w:t(?:\s[^>]*)?>[\s\S]*?<\/w:t>/g
  let first = true
  let replaced = false
  const next = mapDocxOutsideTextboxes(xml, (chunk) => {
    if (!/<w:t(?:\s[^>]*)?>[\s\S]*?<\/w:t>/.test(chunk)) return chunk
    replaced = true
    return chunk.replace(textRe, () => {
      const content = first ? escapeHtml(text) : ''
      first = false
      return `<w:t xml:space="preserve">${content}</w:t>`
    })
  })
  if (replaced) return next

  const runMatch = findDocxOutsideTextboxMatch(xml, /<w:r(?:\s[^>]*)?>[\s\S]*?<\/w:r>/)
  if (runMatch) {
    const insertAt = runMatch.start + runMatch.xml.lastIndexOf('</w:r>')
    return `${xml.slice(0, insertAt)}<w:t xml:space="preserve">${escapeHtml(
      text,
    )}</w:t>${xml.slice(insertAt)}`
  }

  const open = /^<w:p(?:\s[^>]*)?>/.exec(xml)
  if (!open) return null
  const pPr = /<w:pPr>[\s\S]*?<\/w:pPr>/.exec(maskDocxTextboxes(xml))?.[0] ?? ''
  const runXml = `<w:r><w:t xml:space="preserve">${escapeHtml(text)}</w:t></w:r>`
  if (docxTextboxRegions(xml).length > 0) {
    const insertAt = open[0].length + (xml.startsWith(pPr, open[0].length) ? pPr.length : 0)
    return `${xml.slice(0, insertAt)}${runXml}${xml.slice(insertAt)}`
  }
  return `${open[0]}${pPr}${runXml}</w:p>`
}
interface LoadedDocxXml {
  readonly zip: JSZip
  readonly xml: string
}

async function loadDocumentXml(
  data: Uint8Array,
): Promise<LoadedDocxXml | { readonly reason: DocxPatchReason }> {
  let zip: JSZip
  try {
    // 压缩包库只在用户真正接受修订写回 Word 时才需要，按需加载避免进全站首屏包。
    const { default: JSZipImpl } = await import('jszip')
    zip = await JSZipImpl.loadAsync(data)
  } catch {
    return { reason: 'not-docx' }
  }

  const entry = zip.file('word/document.xml')
  if (!entry) return { reason: 'no-document' }

  try {
    const xml = await entry.async('string')
    return { zip, xml }
  } catch {
    return { reason: 'zip-failed' }
  }
}

const DOCX_DRAWING_RE_SOURCE = '<w:drawing(?:\\s[^>]*)?>[\\s\\S]*?<\\/w:drawing>'
const DOCX_EMU_PER_CM = 360000

interface DocxDrawingMatch {
  readonly sourceIndex: number
  readonly start: number
  readonly end: number
  readonly xml: string
}

function docxDrawingMatches(xml: string): DocxDrawingMatch[] {
  return Array.from(xml.matchAll(new RegExp(DOCX_DRAWING_RE_SOURCE, 'g'))).map((match, index) => ({
    sourceIndex: index,
    start: match.index ?? 0,
    end: (match.index ?? 0) + match[0].length,
    xml: match[0],
  }))
}

function xmlAttr(tag: string, name: string): string | undefined {
  const match = new RegExp(`\\b${name}="([^"]*)"`).exec(tag)
  return match?.[1] !== undefined ? decodeHtmlEntities(match[1]) : undefined
}

function docxMediaInfo(path: string): { readonly mime: string } | null {
  const ext = path.toLowerCase().split('.').pop() ?? ''
  if (ext === 'png') return { mime: 'image/png' }
  if (ext === 'jpg' || ext === 'jpeg') return { mime: 'image/jpeg' }
  if (ext === 'gif') return { mime: 'image/gif' }
  return null
}

function normalizeDocxMediaTarget(target: string): string {
  const cleaned = target.replace(/\\/g, '/').trim()
  if (cleaned.startsWith('/')) return cleaned.replace(/^\/+/, '')
  const parts = ['word']
  for (const segment of cleaned.split('/')) {
    if (!segment || segment === '.') continue
    if (segment === '..') parts.pop()
    else parts.push(segment)
  }
  return parts.join('/')
}

async function readDocxImageRelationships(zip: JSZip): Promise<Map<string, string>> {
  const relsEntry = zip.file('word/_rels/document.xml.rels')
  const result = new Map<string, string>()
  if (!relsEntry) return result
  let relsXml = ''
  try {
    relsXml = await relsEntry.async('string')
  } catch {
    return result
  }
  for (const match of relsXml.matchAll(/<Relationship\b[^>]*>/g)) {
    const tag = match[0]
    const type = xmlAttr(tag, 'Type') ?? ''
    if (!type.endsWith('/image')) continue
    const id = xmlAttr(tag, 'Id')
    const target = xmlAttr(tag, 'Target')
    if (id && target) result.set(id, normalizeDocxMediaTarget(target))
  }
  return result
}

/** 图片旋转角度归一化到 0–359.9 度（顺时针）。 */
export function normalizeDocxImageRotation(value: number): number {
  if (!Number.isFinite(value)) return 0
  const wrapped = ((value % 360) + 360) % 360
  return Math.round(wrapped * 10) / 10
}

/** 图片四边裁剪比例归一化：每边 0–0.98，左右/上下合计不超过 0.98。 */
export function normalizeDocxImageCrop(crop: DocxImageCrop): DocxImageCrop {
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

export function docxImageCropIsEmpty(crop: DocxImageCrop): boolean {
  return crop.left === 0 && crop.top === 0 && crop.right === 0 && crop.bottom === 0
}

function docxDrawingRotation(drawingXml: string): number {
  const xfrmTag = /<a:xfrm\b[^>]*>/.exec(drawingXml)?.[0]
  const raw = xfrmTag ? xmlAttr(xfrmTag, 'rot') : undefined
  const value = raw !== undefined ? Number(raw) : 0
  return Number.isFinite(value) ? normalizeDocxImageRotation(value / 60000) : 0
}

function docxDrawingWrap(drawingXml: string): DocxImageWrap {
  const anchorTag = /<wp:anchor\b[^>]*>/.exec(drawingXml)?.[0]
  if (!anchorTag) return 'inline'
  if (/<wp:wrapTopAndBottom\b/.test(drawingXml)) return 'topBottom'
  if (/<wp:wrapSquare\b/.test(drawingXml)) return 'square'
  if (/<wp:wrapTight\b|<wp:wrapThrough\b/.test(drawingXml)) return 'tight'
  if (/<wp:wrapNone\b/.test(drawingXml)) {
    return /\bbehindDoc="(?:1|true)"/.test(anchorTag) ? 'behind' : 'inFront'
  }
  return /\bbehindDoc="(?:1|true)"/.test(anchorTag) ? 'behind' : 'inFront'
}

function docxImageWrapIsValid(value: unknown): value is DocxImageWrap {
  return (
    value === 'inline' ||
    value === 'square' ||
    value === 'tight' ||
    value === 'topBottom' ||
    value === 'behind' ||
    value === 'inFront'
  )
}

function removeDocxWrapTags(xml: string): string {
  return xml
    .replace(/<wp:wrapSquare\b[^>]*\/>/g, '')
    .replace(/<wp:wrapTight\b[^>]*>[\s\S]*?<\/wp:wrapTight>/g, '')
    .replace(/<wp:wrapThrough\b[^>]*>[\s\S]*?<\/wp:wrapThrough>/g, '')
    .replace(/<wp:wrapTopAndBottom\b[^>]*\/>/g, '')
    .replace(/<wp:wrapNone\b[^>]*\/>/g, '')
}

function docxWrapMarkup(wrap: DocxImageWrap): string {
  if (wrap === 'square') return '<wp:wrapSquare wrapText="bothSides"/>'
  if (wrap === 'tight') {
    return (
      '<wp:wrapTight wrapText="bothSides">' +
      '<wp:wrapPolygon edited="0">' +
      '<wp:start x="0" y="0"/><wp:lineTo x="0" y="21600"/>' +
      '<wp:lineTo x="21600" y="21600"/><wp:lineTo x="21600" y="0"/>' +
      '<wp:lineTo x="0" y="0"/>' +
      '</wp:wrapPolygon></wp:wrapTight>'
    )
  }
  if (wrap === 'topBottom') return '<wp:wrapTopAndBottom/>'
  return '<wp:wrapNone/>'
}

function applyDocxImageWrapToDrawing(drawingXml: string, wrap: DocxImageWrap): string {
  const inlineTag = /<wp:inline\b[^>]*>/.exec(drawingXml)?.[0]
  const anchorTag = /<wp:anchor\b[^>]*>/.exec(drawingXml)?.[0]
  if (!inlineTag && !anchorTag) return drawingXml
  if (wrap === 'inline') {
    if (inlineTag) return drawingXml
    const ns = /xmlns:wp="[^"]*"/.exec(anchorTag!)?.[0]
    let next = removeDocxWrapTags(drawingXml)
      .replace(/<wp:simplePos\b[^>]*\/>/g, '')
      .replace(/<wp:positionH\b[^>]*>[\s\S]*?<\/wp:positionH>/g, '')
      .replace(/<wp:positionV\b[^>]*>[\s\S]*?<\/wp:positionV>/g, '')
    const inlineOpen = `<wp:inline${ns ? ` ${ns}` : ''} distT="0" distB="0" distL="0" distR="0">`
    next = next.replace(anchorTag!, inlineOpen).replace('</wp:anchor>', '</wp:inline>')
    return next
  }
  const behind = wrap === 'behind' ? '1' : '0'
  let next = removeDocxWrapTags(drawingXml)
  if (inlineTag) {
    const ns = /xmlns:wp="[^"]*"/.exec(inlineTag)?.[0]
    const anchorOpen =
      `<wp:anchor${ns ? ` ${ns}` : ''} distT="0" distB="0" distL="114300" distR="114300" ` +
      `simplePos="0" relativeHeight="251658240" behindDoc="${behind}" locked="0" ` +
      `layoutInCell="1" allowOverlap="1">` +
      `<wp:simplePos x="0" y="0"/>` +
      `<wp:positionH relativeFrom="column"><wp:posOffset>0</wp:posOffset></wp:positionH>` +
      `<wp:positionV relativeFrom="paragraph"><wp:posOffset>0</wp:posOffset></wp:positionV>`
    next = next.replace(inlineTag, anchorOpen).replace('</wp:inline>', '</wp:anchor>')
  } else {
    const anchorOpen = anchorTag!.replace(/\bbehindDoc="[^"]*"/, `behindDoc="${behind}"`)
    const withBehind = /\bbehindDoc=/.test(anchorOpen)
      ? anchorOpen
      : insertTagAttribute(anchorOpen, 'behindDoc', behind)
    next = next.replace(anchorTag!, withBehind)
  }
  const wrapMarkup = docxWrapMarkup(wrap)
  next = next.replace(/(<wp:docPr\b)/, `${wrapMarkup}$1`)
  return next
}

function docxDrawingCrop(drawingXml: string): DocxImageCrop {
  const tag = /<a:srcRect\b[^>]*\/?>/.exec(drawingXml)?.[0]
  if (!tag) return { left: 0, top: 0, right: 0, bottom: 0 }
  const part = (name: string): number => {
    const raw = xmlAttr(tag, name)
    const value = raw !== undefined ? Number(raw) : 0
    return Number.isFinite(value) ? value / 100000 : 0
  }
  return normalizeDocxImageCrop({
    left: part('l'),
    top: part('t'),
    right: part('r'),
    bottom: part('b'),
  })
}

async function extractDocxImages(zip: JSZip, xml: string): Promise<DocxEditableImage[]> {
  const relationships = await readDocxImageRelationships(zip)
  const images: DocxEditableImage[] = []
  for (const drawing of docxDrawingMatches(xml)) {
    const blipTag = /<a:blip\b[^>]*>/.exec(drawing.xml)?.[0]
    const rid = blipTag ? xmlAttr(blipTag, 'r:embed') : undefined
    if (!rid) continue
    const path = relationships.get(rid)
    if (!path) continue
    const media = docxMediaInfo(path)
    if (!media) continue
    const entry = zip.file(path)
    if (!entry) continue
    let base64 = ''
    try {
      base64 = await entry.async('base64')
    } catch {
      continue
    }
    if (!base64) continue
    const docPrTag = /<wp:docPr\b[^>]*>/.exec(drawing.xml)?.[0]
    const name = (docPrTag ? xmlAttr(docPrTag, 'name') : undefined) || `图片 ${images.length + 1}`
    const extentTag =
      /<wp:extent\b[^>]*>/.exec(drawing.xml)?.[0] ?? /<a:ext\b[^>]*>/.exec(drawing.xml)?.[0]
    const cx = Number(extentTag ? xmlAttr(extentTag, 'cx') : NaN)
    const cy = Number(extentTag ? xmlAttr(extentTag, 'cy') : NaN)
    const widthCm =
      Number.isFinite(cx) && cx > 0 ? Math.round((cx / DOCX_EMU_PER_CM) * 100) / 100 : 10
    const heightCm =
      Number.isFinite(cy) && cy > 0 ? Math.round((cy / DOCX_EMU_PER_CM) * 100) / 100 : 7.5
    images.push({
      sourceIndex: drawing.sourceIndex,
      name,
      src: `data:${media.mime};base64,${base64}`,
      widthCm,
      heightCm,
      rotation: docxDrawingRotation(drawing.xml),
      crop: docxDrawingCrop(drawing.xml),
      wrap: docxDrawingWrap(drawing.xml),
    })
  }
  return images
}

function clampDocxImageCm(value: number): number | null {
  if (!Number.isFinite(value)) return null
  const clamped = Math.min(100, Math.max(0.2, value))
  return Math.round(clamped * 100) / 100
}

/** 按图片真实宽高比给出 Word 插图默认尺寸（宽 12cm，过高时按 18cm 等比缩放）。 */
export function defaultDocxImageSize(dataUrl: string): {
  readonly widthCm: number
  readonly heightCm: number
} {
  const parsed = parseOfficeImageDataUrl(dataUrl)
  const aspect = parsed && parsed.height > 0 ? parsed.width / parsed.height : 1
  let widthCm = 12
  let heightCm = widthCm / aspect
  if (heightCm > 18) {
    heightCm = 18
    widthCm = heightCm * aspect
  }
  return {
    widthCm: clampDocxImageCm(widthCm) ?? 12,
    heightCm: clampDocxImageCm(heightCm) ?? 9,
  }
}

function nextDocxMediaNumber(zip: JSZip): number {
  let max = 0
  zip.forEach((path) => {
    const match = /^word\/media\/image(\d+)\./i.exec(path)
    if (match?.[1]) max = Math.max(max, Number(match[1]))
  })
  return max + 1
}

function storeDocxImageAsset(
  zip: JSZip,
  state: { nextMediaNumber: number; defaults: Map<string, string> },
  image: ParsedOfficeImage,
): string {
  let path = ''
  do {
    path = `word/media/image${state.nextMediaNumber++}.${image.ext}`
  } while (zip.file(path))
  zip.file(path, image.bytes)
  state.defaults.set(image.ext, image.mime)
  return path
}

function addDocxImageRelationship(
  raw: string | undefined,
  mediaPath: string,
): { readonly xml: string; readonly rid: string } | null {
  const source =
    raw ??
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"></Relationships>'
  const usedIds = new Set<string>()
  let max = 0
  for (const match of source.matchAll(/<Relationship\b[^>]*>/g)) {
    const id = xmlAttr(match[0], 'Id') ?? ''
    if (id) usedIds.add(id)
    const numeric = /^rId(\d+)$/.exec(id)
    if (numeric?.[1]) max = Math.max(max, Number(numeric[1]))
  }
  let next = max + 1
  while (usedIds.has(`rId${next}`)) next += 1
  const rid = `rId${next}`
  const closeIndex = source.lastIndexOf('</Relationships>')
  if (closeIndex < 0) return null
  const target = mediaPath.startsWith('word/') ? mediaPath.slice(5) : mediaPath
  const relationship = `<Relationship Id="${rid}" Type="${OFFICE_IMAGE_REL_TYPE}" Target="${escapeXmlAttr(target)}"/>`
  return {
    xml: `${source.slice(0, closeIndex)}${relationship}${source.slice(closeIndex)}`,
    rid,
  }
}

async function applyDocxImageContentTypes(
  zip: JSZip,
  defaults: ReadonlyMap<string, string>,
): Promise<boolean> {
  if (defaults.size === 0) return true
  const entry = zip.file('[Content_Types].xml')
  if (!entry) return false
  let xml = ''
  try {
    xml = await entry.async('string')
  } catch {
    return false
  }
  let changed = false
  for (const [ext, mime] of defaults) {
    const existing = new RegExp(`<Default\\b[^>]*\\bExtension="${ext}"`, 'i').test(xml)
    if (existing) continue
    const tag = `<Default Extension="${ext}" ContentType="${mime}"/>`
    const overrideIndex = xml.search(/<Override\b/)
    const closeIndex = xml.lastIndexOf('</Types>')
    const insertAt = overrideIndex >= 0 ? overrideIndex : closeIndex
    if (insertAt < 0) return false
    xml = `${xml.slice(0, insertAt)}${tag}${xml.slice(insertAt)}`
    changed = true
  }
  if (changed) zip.file('[Content_Types].xml', xml)
  return true
}

function insertTagAttribute(tag: string, name: string, value: string): string {
  if (tag.endsWith('/>')) return `${tag.slice(0, -2)} ${name}="${value}"/>`
  return `${tag.slice(0, -1)} ${name}="${value}">`
}

function setCxCyAttributes(tag: string, cx: number, cy: number): string {
  let next = tag
  next = /\bcx="[^"]*"/.test(next)
    ? next.replace(/\bcx="[^"]*"/, `cx="${cx}"`)
    : insertTagAttribute(next, 'cx', String(cx))
  next = /\bcy="[^"]*"/.test(next)
    ? next.replace(/\bcy="[^"]*"/, `cy="${cy}"`)
    : insertTagAttribute(next, 'cy', String(cy))
  return next
}

function applyDocxImageSizeToDrawing(
  drawingXml: string,
  size: { readonly widthCm: number; readonly heightCm: number },
): string {
  const cx = Math.max(1, Math.round(size.widthCm * DOCX_EMU_PER_CM))
  const cy = Math.max(1, Math.round(size.heightCm * DOCX_EMU_PER_CM))
  return drawingXml
    .replace(/<wp:extent\b[^>]*>/g, (tag) => setCxCyAttributes(tag, cx, cy))
    .replace(/<a:ext\b[^>]*>/g, (tag) => setCxCyAttributes(tag, cx, cy))
}

function applyDocxImageStyleToDrawing(
  drawingXml: string,
  style: { readonly rotation?: number; readonly crop?: DocxImageCrop },
): string {
  let next = drawingXml
  if (style.rotation !== undefined) {
    const rotation = normalizeDocxImageRotation(style.rotation)
    next = next.replace(/<a:xfrm\b[^>]*>/, (tag) => {
      if (rotation === 0) return tag.replace(/\s+rot="[^"]*"/, '')
      const raw = String(Math.round(rotation * 60000))
      return /\brot="[^"]*"/.test(tag)
        ? tag.replace(/\brot="[^"]*"/, `rot="${raw}"`)
        : insertTagAttribute(tag, 'rot', raw)
    })
  }
  if (style.crop) {
    const crop = normalizeDocxImageCrop(style.crop)
    const empty = docxImageCropIsEmpty(crop)
    const srcRect = empty
      ? ''
      : `<a:srcRect l="${Math.round(crop.left * 100000)}" t="${Math.round(crop.top * 100000)}" r="${Math.round(crop.right * 100000)}" b="${Math.round(crop.bottom * 100000)}"/>`
    if (/<a:srcRect\b[^>]*\/?>/.test(next)) {
      next = next.replace(/<a:srcRect\b[^>]*\/?>/, srcRect)
    } else if (!empty) {
      next = next.replace(/<a:blip\b[^>]*\/?>/, (tag) => `${tag}${srcRect}`)
    }
  }
  return next
}

function replaceDocxBlipEmbed(drawingXml: string, rid: string): string | null {
  const blipRe = /<a:blip\b[^>]*>/
  const blipTag = blipRe.exec(drawingXml)?.[0]
  if (!blipTag) return null
  const nextTag = /\br:embed="[^"]*"/.test(blipTag)
    ? blipTag.replace(/\br:embed="[^"]*"/, `r:embed="${rid}"`)
    : insertTagAttribute(blipTag, 'r:embed', rid)
  return drawingXml.replace(blipRe, nextTag)
}

function findEnclosingRunStart(xml: string, start: number): number {
  let index = xml.lastIndexOf('<w:r', start)
  while (index >= 0) {
    const next = xml[index + 4]
    if (next === '>' || next === ' ' || next === '\t' || next === '\n' || next === '\r') {
      return index
    }
    index = xml.lastIndexOf('<w:r', index - 1)
  }
  return -1
}

function docxDrawingRemovalRange(
  xml: string,
  start: number,
  end: number,
): { readonly start: number; readonly end: number } {
  const runStart = findEnclosingRunStart(xml, start)
  if (runStart >= 0) {
    const openEnd = xml.indexOf('>', runStart)
    const runClose = xml.indexOf('</w:r>', end)
    if (openEnd >= 0 && openEnd < start && runClose >= 0) {
      const runEnd = runClose + '</w:r>'.length
      const rest = xml
        .slice(runStart, runEnd)
        .replace(/^<w:r(?:\s+[^>]*)?>/, '')
        .replace(/<\/w:r>$/, '')
        .replace(/<w:rPr>[\s\S]*?<\/w:rPr>|<w:rPr\/>/g, '')
        .replace(new RegExp(DOCX_DRAWING_RE_SOURCE, 'g'), '')
        .trim()
      if (rest === '') return { start: runStart, end: runEnd }
    }
  }
  return { start, end }
}

function docxDrawingIdentity(xml: string): {
  readonly maxId: number
  readonly names: Set<string>
} {
  let maxId = 0
  const names = new Set<string>()
  for (const match of xml.matchAll(/<(?:wp:docPr|pic:cNvPr)\b[^>]*>/g)) {
    const tag = match[0]
    const id = Number.parseInt(xmlAttr(tag, 'id') ?? '', 10)
    if (Number.isFinite(id)) maxId = Math.max(maxId, id)
    const name = xmlAttr(tag, 'name')
    if (name) names.add(name)
  }
  return { maxId, names }
}

function nextDocxImageName(names: ReadonlySet<string>): string {
  let ordinal = 1
  while (names.has(`图片 ${ordinal}`)) ordinal += 1
  return `图片 ${ordinal}`
}

function buildDocxImageParagraphXml(
  rid: string,
  docPrId: number,
  name: string,
  size: { readonly widthCm: number; readonly heightCm: number },
  style: {
    readonly rotation?: number
    readonly crop?: DocxImageCrop
    readonly wrap?: DocxImageWrap
  } = {},
): string {
  const cx = Math.max(1, Math.round(size.widthCm * DOCX_EMU_PER_CM))
  const cy = Math.max(1, Math.round(size.heightCm * DOCX_EMU_PER_CM))
  const safeName = escapeXmlAttr(name)
  const rotation = normalizeDocxImageRotation(style.rotation ?? 0)
  const rotAttr = rotation === 0 ? '' : ` rot="${Math.round(rotation * 60000)}"`
  const crop = normalizeDocxImageCrop(style.crop ?? { left: 0, top: 0, right: 0, bottom: 0 })
  const srcRect = docxImageCropIsEmpty(crop)
    ? ''
    : `<a:srcRect l="${Math.round(crop.left * 100000)}" t="${Math.round(crop.top * 100000)}" r="${Math.round(crop.right * 100000)}" b="${Math.round(crop.bottom * 100000)}"/>`
  const built =
    `<w:p><w:r><w:drawing>` +
    `<wp:inline xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing" distT="0" distB="0" distL="0" distR="0">` +
    `<wp:extent cx="${cx}" cy="${cy}"/>` +
    `<wp:effectExtent l="0" t="0" r="0" b="0"/>` +
    `<wp:docPr id="${docPrId}" name="${safeName}"/>` +
    `<wp:cNvGraphicFramePr><a:graphicFrameLocks xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" noChangeAspect="1"/></wp:cNvGraphicFramePr>` +
    `<a:graphic xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main">` +
    `<a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture">` +
    `<pic:pic xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture">` +
    `<pic:nvPicPr><pic:cNvPr id="${docPrId}" name="${safeName}"/><pic:cNvPicPr/></pic:nvPicPr>` +
    `<pic:blipFill><a:blip xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" r:embed="${rid}"/>${srcRect}<a:stretch><a:fillRect/></a:stretch></pic:blipFill>` +
    `<pic:spPr><a:xfrm${rotAttr}><a:off x="0" y="0"/><a:ext cx="${cx}" cy="${cy}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr>` +
    `</pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r></w:p>`
  const wrap = style.wrap && style.wrap !== 'inline' ? style.wrap : null
  return wrap ? applyDocxImageWrapToDrawing(built, wrap) : built
}

/** 仅改写 Word 文档中的图片（替换、尺寸、删除、插入），段落文字原样保留。 */
export async function patchDocxImages(
  data: Uint8Array,
  patch: DocxImagePatch,
): Promise<DocxPatchResult> {
  const loaded = await loadDocumentXml(data)
  if ('reason' in loaded) return { bytes: null, reason: loaded.reason }
  return applyDocxImagePatch(loaded.zip, loaded.xml, patch, data)
}

async function applyDocxImagePatch(
  zip: JSZip,
  xml: string,
  patch: DocxImagePatch,
  originalData: Uint8Array,
): Promise<DocxPatchResult> {
  const rawEdits = patch.imageEdits ?? []
  const rawSizes = patch.imageSizeEdits ?? []
  const deleted = new Set(patch.deletedImageSources ?? [])
  const rawAdds = patch.addedImages ?? []
  const opCount = rawEdits.length + rawSizes.length + deleted.size + rawAdds.length
  if (opCount === 0) {
    return {
      bytes: originalData,
      changedImages: 0,
      replacedParagraphs: 0,
      insertedParagraphs: 0,
      deletedParagraphs: 0,
    }
  }

  const drawings = docxDrawingMatches(xml)
  const hasPicture = (sourceIndex: number): boolean => {
    const drawing = drawings[sourceIndex]
    if (!drawing) return false
    const blipTag = /<a:blip\b[^>]*>/.exec(drawing.xml)?.[0]
    return !!blipTag && !!xmlAttr(blipTag, 'r:embed')
  }
  for (const sourceIndex of deleted) {
    if (!Number.isInteger(sourceIndex) || !hasPicture(sourceIndex)) {
      return { bytes: null, reason: 'image-missing' }
    }
  }
  for (const edit of rawEdits) {
    if (!Number.isInteger(edit.sourceIndex) || !hasPicture(edit.sourceIndex)) {
      return { bytes: null, reason: 'image-missing' }
    }
    if (deleted.has(edit.sourceIndex)) return { bytes: null, reason: 'image-missing' }
  }
  for (const edit of rawSizes) {
    if (!Number.isInteger(edit.sourceIndex) || !hasPicture(edit.sourceIndex)) {
      return { bytes: null, reason: 'image-missing' }
    }
    if (deleted.has(edit.sourceIndex)) return { bytes: null, reason: 'image-missing' }
  }

  const parsedEdits = new Map<number, ParsedOfficeImage>()
  for (const edit of rawEdits) {
    const parsed = parseOfficeImageDataUrl(edit.dataUrl)
    if (!parsed) return { bytes: null, reason: 'image-invalid' }
    parsedEdits.set(edit.sourceIndex, parsed)
  }
  const sizeEdits = new Map<
    number,
    {
      readonly widthCm?: number
      readonly heightCm?: number
      readonly rotation?: number
      readonly crop?: DocxImageCrop
      readonly wrap?: DocxImageWrap
    }
  >()
  for (const edit of rawSizes) {
    if (!Number.isInteger(edit.sourceIndex) || !hasPicture(edit.sourceIndex)) {
      return { bytes: null, reason: 'image-missing' }
    }
    if (deleted.has(edit.sourceIndex)) return { bytes: null, reason: 'image-missing' }
    const widthCm = edit.widthCm === undefined ? undefined : clampDocxImageCm(edit.widthCm)
    const heightCm = edit.heightCm === undefined ? undefined : clampDocxImageCm(edit.heightCm)
    if (
      (edit.widthCm !== undefined && widthCm === null) ||
      (edit.heightCm !== undefined && heightCm === null)
    ) {
      return { bytes: null, reason: 'image-invalid' }
    }
    if (edit.rotation !== undefined && edit.rotation !== null && !Number.isFinite(edit.rotation)) {
      return { bytes: null, reason: 'image-invalid' }
    }
    if (edit.wrap !== undefined && !docxImageWrapIsValid(edit.wrap)) {
      return { bytes: null, reason: 'image-invalid' }
    }
    sizeEdits.set(edit.sourceIndex, {
      ...(widthCm !== undefined && widthCm !== null ? { widthCm } : {}),
      ...(heightCm !== undefined && heightCm !== null ? { heightCm } : {}),
      ...(edit.rotation !== undefined && edit.rotation !== null
        ? { rotation: normalizeDocxImageRotation(edit.rotation) }
        : {}),
      ...(edit.crop ? { crop: normalizeDocxImageCrop(edit.crop) } : {}),
      ...(edit.wrap ? { wrap: edit.wrap } : {}),
    })
  }
  const parsedAdds: Array<{
    readonly parsed: ParsedOfficeImage
    readonly name?: string
    readonly size: { readonly widthCm: number; readonly heightCm: number }
    readonly style: {
      readonly rotation?: number
      readonly crop?: DocxImageCrop
      readonly wrap?: DocxImageWrap
    }
  }> = []
  for (const item of rawAdds) {
    const parsed = parseOfficeImageDataUrl(item.dataUrl)
    if (!parsed) return { bytes: null, reason: 'image-invalid' }
    const fallback = defaultDocxImageSize(item.dataUrl)
    const widthCm = clampDocxImageCm(item.widthCm ?? fallback.widthCm)
    const heightCm = clampDocxImageCm(item.heightCm ?? fallback.heightCm)
    if (widthCm === null || heightCm === null) return { bytes: null, reason: 'image-invalid' }
    if (
      item.rotation !== undefined &&
      (item.rotation === null || !Number.isFinite(item.rotation))
    ) {
      return { bytes: null, reason: 'image-invalid' }
    }
    if (item.wrap !== undefined && !docxImageWrapIsValid(item.wrap)) {
      return { bytes: null, reason: 'image-invalid' }
    }
    parsedAdds.push({
      parsed,
      name: item.name,
      size: { widthCm, heightCm },
      style: {
        ...(item.rotation !== undefined
          ? { rotation: normalizeDocxImageRotation(item.rotation) }
          : {}),
        ...(item.crop ? { crop: normalizeDocxImageCrop(item.crop) } : {}),
        ...(item.wrap ? { wrap: item.wrap } : {}),
      },
    })
  }

  let relsXml: string | undefined
  try {
    relsXml = await zip.file('word/_rels/document.xml.rels')?.async('string')
  } catch {
    relsXml = undefined
  }
  let relsChanged = false
  const state = { nextMediaNumber: nextDocxMediaNumber(zip), defaults: new Map<string, string>() }
  const storeAndRelate = (parsed: ParsedOfficeImage): string | null => {
    const mediaPath = storeDocxImageAsset(zip, state, parsed)
    const relation = addDocxImageRelationship(relsXml, mediaPath)
    if (!relation) return null
    relsXml = relation.xml
    relsChanged = true
    return relation.rid
  }

  const editRids = new Map<number, string>()
  for (const [sourceIndex, parsed] of parsedEdits) {
    const rid = storeAndRelate(parsed)
    if (!rid) return { bytes: null, reason: 'xml-failed' }
    editRids.set(sourceIndex, rid)
  }
  const addedPrepared: Array<{
    readonly rid: string
    readonly name?: string
    readonly size: { readonly widthCm: number; readonly heightCm: number }
    readonly style: {
      readonly rotation?: number
      readonly crop?: DocxImageCrop
      readonly wrap?: DocxImageWrap
    }
  }> = []
  for (const item of parsedAdds) {
    const rid = storeAndRelate(item.parsed)
    if (!rid) return { bytes: null, reason: 'xml-failed' }
    addedPrepared.push({ rid, name: item.name, size: item.size, style: item.style })
  }

  interface SpanEdit {
    readonly start: number
    readonly end: number
    readonly replacement: string
  }
  const spanEdits: SpanEdit[] = []
  for (const drawing of drawings) {
    if (deleted.has(drawing.sourceIndex)) {
      const range = docxDrawingRemovalRange(xml, drawing.start, drawing.end)
      spanEdits.push({ ...range, replacement: '' })
      continue
    }
    const rid = editRids.get(drawing.sourceIndex)
    const size = sizeEdits.get(drawing.sourceIndex)
    if (!rid && !size) continue
    let next = drawing.xml
    if (rid) {
      const replaced = replaceDocxBlipEmbed(next, rid)
      if (!replaced) return { bytes: null, reason: 'xml-failed' }
      next = replaced
    }
    if (size) {
      if (size.widthCm !== undefined && size.heightCm !== undefined) {
        next = applyDocxImageSizeToDrawing(next, {
          widthCm: size.widthCm,
          heightCm: size.heightCm,
        })
      }
      next = applyDocxImageStyleToDrawing(next, {
        ...(size.rotation !== undefined ? { rotation: size.rotation } : {}),
        ...(size.crop ? { crop: size.crop } : {}),
      })
      if (size.wrap) next = applyDocxImageWrapToDrawing(next, size.wrap)
    }
    spanEdits.push({ start: drawing.start, end: drawing.end, replacement: next })
  }
  spanEdits.sort((a, b) => b.start - a.start)
  let nextXml = xml
  for (const span of spanEdits) {
    nextXml = `${nextXml.slice(0, span.start)}${span.replacement}${nextXml.slice(span.end)}`
  }

  if (addedPrepared.length > 0) {
    const bodyClose = nextXml.lastIndexOf('</w:body>')
    if (bodyClose < 0) return { bytes: null, reason: 'xml-failed' }
    const sectPr = nextXml.lastIndexOf('<w:sectPr', bodyClose)
    const insertAt = sectPr >= 0 ? sectPr : bodyClose
    const identity = docxDrawingIdentity(nextXml)
    let nextId = identity.maxId
    const names = new Set(identity.names)
    const paragraphsXml = addedPrepared
      .map((item) => {
        nextId += 1
        const requested = item.name?.trim()
        const name = requested && !names.has(requested) ? requested : nextDocxImageName(names)
        names.add(name)
        return buildDocxImageParagraphXml(item.rid, nextId, name, item.size, item.style)
      })
      .join('')
    nextXml = `${nextXml.slice(0, insertAt)}${paragraphsXml}${nextXml.slice(insertAt)}`
  }

  try {
    zip.file('word/document.xml', nextXml)
    if (relsChanged && relsXml !== undefined) {
      zip.file('word/_rels/document.xml.rels', relsXml)
    }
    if (!(await applyDocxImageContentTypes(zip, state.defaults))) {
      return { bytes: null, reason: 'xml-failed' }
    }
    const bytes = await zip.generateAsync({ type: 'uint8array', compression: 'DEFLATE' })
    return {
      bytes,
      changedImages: opCount,
      replacedParagraphs: 0,
      insertedParagraphs: 0,
      deletedParagraphs: 0,
    }
  } catch {
    return { bytes: null, reason: 'zip-failed' }
  }
}

interface XmlRegion {
  readonly start: number
  readonly end: number
}

function documentTableRegions(xml: string): XmlRegion[] {
  const tokenRe = /<(\/?)(w:tbl)\b[^>]*?(\/?)>/g
  const regions: XmlRegion[] = []
  const masked = maskDocxTextboxes(xml)
  let depth = 0
  let start = -1
  let match: RegExpExecArray | null
  while ((match = tokenRe.exec(masked)) !== null) {
    const closing = match[1] === '/'
    const selfClosing = match[3] === '/'
    if (closing) {
      depth -= 1
      if (depth === 0 && start >= 0) {
        regions.push({ start, end: match.index + match[0].length })
        start = -1
      }
    } else if (!selfClosing) {
      if (depth === 0) start = match.index
      depth += 1
    }
  }
  return regions
}
function findChildRegions(
  xml: string,
  rootTag: 'w:tbl' | 'w:tr',
  childTag: 'w:tr' | 'w:tc',
): XmlRegion[] {
  const openMatch = new RegExp(`^<${rootTag}(?:\\s[^>]*)?>`).exec(xml)
  if (!openMatch) return []
  const closeIndex = xml.lastIndexOf(`</${rootTag}>`)
  if (closeIndex < 0 || closeIndex <= openMatch[0].length) return []
  const innerStart = openMatch[0].length
  const inner = xml.slice(innerStart, closeIndex)
  const tokenRe = /<(\/?)(w:tbl|w:tr|w:tc)\b[^>]*?(\/?)>/g
  const regions: XmlRegion[] = []
  let nestedTableDepth = 0
  let childStart = -1
  let match: RegExpExecArray | null
  while ((match = tokenRe.exec(inner)) !== null) {
    const closing = match[1] === '/'
    const tag = match[2]
    const selfClosing = match[3] === '/'
    if (tag === 'w:tbl') {
      if (closing) nestedTableDepth = Math.max(0, nestedTableDepth - 1)
      else if (!selfClosing) nestedTableDepth += 1
      continue
    }
    if (nestedTableDepth > 0 || tag !== childTag) continue
    if (closing) {
      if (childStart >= 0) {
        regions.push({
          start: innerStart + childStart,
          end: innerStart + match.index + match[0].length,
        })
        childStart = -1
      }
    } else if (!selfClosing && childStart < 0) {
      childStart = match.index
    }
  }
  return regions
}

interface DocxRowNode {
  readonly start: number
  readonly end: number
  readonly xml: string
  readonly cells: readonly (XmlRegion & { readonly xml: string })[]
}

interface DocxTableNode {
  readonly start: number
  readonly end: number
  readonly xml: string
  readonly rows: readonly DocxRowNode[]
}

function parseDocxRowNodes(rowXml: string, base: number): DocxRowNode[] {
  const rowRegions = findChildRegions(rowXml, 'w:tbl', 'w:tr')
  return rowRegions.map((rowRegion) => {
    const inner = rowXml.slice(rowRegion.start, rowRegion.end)
    const cells = findChildRegions(inner, 'w:tr', 'w:tc').map((cellRegion) => ({
      ...cellRegion,
      xml: inner.slice(cellRegion.start, cellRegion.end),
    }))
    return {
      start: base + rowRegion.start,
      end: base + rowRegion.end,
      xml: inner,
      cells,
    }
  })
}

function parseDocxTableNodes(xml: string): DocxTableNode[] {
  return documentTableRegions(xml).map((region) => {
    const tableXml = xml.slice(region.start, region.end)
    return {
      start: region.start,
      end: region.end,
      xml: tableXml,
      rows: parseDocxRowNodes(tableXml, region.start),
    }
  })
}

function stripNestedDocxTables(cellXml: string): string {
  const regions = documentTableRegions(cellXml)
  if (regions.length === 0) return cellXml
  let next = cellXml
  for (const region of [...regions].reverse()) {
    next = `${next.slice(0, region.start)}${next.slice(region.end)}`
  }
  return next
}

function docxCellText(cellXml: string): string {
  const scrubbed = maskDocxTextboxes(stripNestedDocxTables(cellXml))
  const paragraphs = scrubbed.match(/<w:p(?:\s+[^>]*)?(?:\/>|>[\s\S]*?<\/w:p>)/g) ?? []
  return paragraphs
    .map((paragraph) => paragraphText(paragraph))
    .join('\n')
    .trim()
}

function docxCellAlignOf(cellXml: string): DocxTableCellAlign | undefined {
  const paragraph = /<w:p(?:\s+[^>]*)?(?:\/>|>[\s\S]*?<\/w:p>)/.exec(cellXml)?.[0] ?? ''
  const pPr = /<w:pPr>[\s\S]*?<\/w:pPr>/.exec(paragraph)?.[0] ?? ''
  const value = /<w:jc\b[^>]*w:val="([^"]+)"/.exec(pPr)?.[1]?.toLowerCase()
  if (value === 'center') return 'center'
  if (value === 'right' || value === 'end') return 'right'
  if (value === 'left' || value === 'start') return 'left'
  return undefined
}

function docxCellMarkOf(cellXml: string, tag: string): boolean | undefined {
  const scrubbed = stripNestedDocxTables(cellXml)
  const runs = scrubbed.match(/<w:r(?:\s+[^>]*)?>[\s\S]*?<\/w:r>/g) ?? []
  let sawTextRun = false
  let allMarked = true
  const pattern = new RegExp(`<w:${tag}(?:\\s+[^>]*)?/>`)
  for (const run of runs) {
    if (!/<w:t(?:\s+[^>]*)?>/.test(run)) continue
    sawTextRun = true
    const rPr = /<w:rPr>[\s\S]*?<\/w:rPr>/.exec(run)?.[0] ?? ''
    const mark = pattern.exec(rPr)
    const marked = !!mark && !/w:val="(?:0|false|off|none)"/i.test(mark[0])
    if (!marked) {
      allMarked = false
      break
    }
  }
  return sawTextRun && allMarked ? true : undefined
}

function docxCellBoldOf(cellXml: string): boolean | undefined {
  return docxCellMarkOf(cellXml, 'b')
}

function docxCellFontSizeOf(cellXml: string): number | undefined {
  const scrubbed = stripNestedDocxTables(cellXml)
  const runs = scrubbed.match(/<w:r(?:\s+[^>]*)?>[\s\S]*?<\/w:r>/g) ?? []
  let sawTextRun = false
  let value: number | undefined
  for (const run of runs) {
    if (!/<w:t(?:\s+[^>]*)?>/.test(run)) continue
    const rPr = /<w:rPr>[\s\S]*?<\/w:rPr>/.exec(run)?.[0] ?? ''
    const halfPoints = Number(/<w:sz\b[^>]*w:val="(\d+)"/.exec(rPr)?.[1])
    if (!Number.isFinite(halfPoints) || halfPoints <= 0) return undefined
    const size = halfPoints / 2
    if (!sawTextRun) value = size
    else if (value !== size) return undefined
    sawTextRun = true
  }
  return sawTextRun ? value : undefined
}

function docxCellColorOf(cellXml: string): string | undefined {
  const scrubbed = stripNestedDocxTables(cellXml)
  const runs = scrubbed.match(/<w:r(?:\s+[^>]*)?>[\s\S]*?<\/w:r>/g) ?? []
  let sawTextRun = false
  let value: string | undefined
  for (const run of runs) {
    if (!/<w:t(?:\s+[^>]*)?>/.test(run)) continue
    const rPr = /<w:rPr>[\s\S]*?<\/w:rPr>/.exec(run)?.[0] ?? ''
    const color = /<w:color\b[^>]*w:val="([0-9A-Fa-f]{6})"/.exec(rPr)?.[1]?.toUpperCase()
    if (!color) return undefined
    if (!sawTextRun) value = color
    else if (value !== color) return undefined
    sawTextRun = true
  }
  return sawTextRun ? value : undefined
}

function docxCellShadeOf(cellXml: string): string | undefined {
  const tcPr = /<w:tcPr>[\s\S]*?<\/w:tcPr>/.exec(cellXml)?.[0] ?? cellXml
  const shd = /<w:shd\b[^>]*\/>/.exec(tcPr)?.[0] ?? ''
  const fill = /w:fill="([0-9A-Fa-f]{6})"/.exec(shd)?.[1]?.toUpperCase()
  if (!fill || fill === 'FFFFFF') return undefined
  return fill
}

function docxCellVerticalOf(cellXml: string): DocxTableCellVertical | undefined {
  const tcPr = /<w:tcPr>[\s\S]*?<\/w:tcPr>/.exec(cellXml)?.[0] ?? cellXml
  const val = /<w:vAlign\b[^>]*w:val="([^"]+)"/.exec(tcPr)?.[1]?.toLowerCase()
  if (val === 'top' || val === 'center' || val === 'bottom') return val
  return undefined
}

function docxCellBordersOf(cellXml: string): DocxTableCellBorders | undefined {
  const tcPr = /<w:tcPr>[\s\S]*?<\/w:tcPr>/.exec(cellXml)?.[0] ?? cellXml
  const block = /<w:tcBorders>([\s\S]*?)<\/w:tcBorders>/.exec(tcPr)?.[1]
  if (!block) return undefined
  const sideOf = (side: 'top' | 'right' | 'bottom' | 'left'): boolean | undefined => {
    const tag = new RegExp(`<w:${side}\\b[^>]*/>`).exec(block)?.[0]
    if (!tag) return undefined
    if (/w:val="nil"/.test(tag)) return false
    if (/w:val="single"/.test(tag) && /w:sz="4"/.test(tag) && /w:color="000000"/.test(tag)) {
      return true
    }
    return undefined
  }
  const top = sideOf('top')
  const right = sideOf('right')
  const bottom = sideOf('bottom')
  const left = sideOf('left')
  if (top === undefined || right === undefined || bottom === undefined || left === undefined) {
    return undefined
  }
  return { top, right, bottom, left }
}

function docxCellStyleOf(cellXml: string): DocxTableCellStyle | null {
  const style: {
    align?: DocxTableCellAlign
    bold?: boolean
    italic?: boolean
    underline?: boolean
    strike?: boolean
    fontSize?: number
    color?: string
    shade?: string
    vertical?: DocxTableCellVertical
    borders?: DocxTableCellBorders
  } = {}
  const align = docxCellAlignOf(cellXml)
  const bold = docxCellBoldOf(cellXml)
  const italic = docxCellMarkOf(cellXml, 'i')
  const underline = docxCellMarkOf(cellXml, 'u')
  const strike = docxCellMarkOf(cellXml, 'strike')
  const fontSize = docxCellFontSizeOf(cellXml)
  const color = docxCellColorOf(cellXml)
  const shade = docxCellShadeOf(cellXml)
  const vertical = docxCellVerticalOf(cellXml)
  const borders = docxCellBordersOf(cellXml)
  if (align) style.align = align
  if (bold) style.bold = bold
  if (italic) style.italic = italic
  if (underline) style.underline = underline
  if (strike) style.strike = strike
  if (fontSize !== undefined) style.fontSize = fontSize
  if (color) style.color = color
  if (shade) style.shade = shade
  if (vertical) style.vertical = vertical
  if (borders) style.borders = borders
  return Object.keys(style).length > 0 ? style : null
}

function docxTableColWidthsOf(tableXml: string, colCount: number): (number | null)[] {
  const grid = /<w:tblGrid>([\s\S]*?)<\/w:tblGrid>/.exec(tableXml)?.[1] ?? ''
  const widths = [...grid.matchAll(/<w:gridCol\b[^>]*\bw:w="(\d+)"/g)]
    .map((match) => Number(match[1]))
    .filter((value) => Number.isFinite(value) && value > 0)
  return Array.from({ length: colCount }, (_, index) => widths[index] ?? null)
}

function docxRowHeightOf(rowXml: string): number | null {
  const trPr = /<w:trPr>[\s\S]*?<\/w:trPr>/.exec(rowXml)?.[0] ?? ''
  const match = /<w:trHeight\b[^>]*\bw:val="(\d+)"/.exec(trPr)
  if (!match) return null
  const value = Number(match[1])
  return Number.isFinite(value) && value > 0 ? value : null
}

function docxTableAlignOf(tableXml: string): DocxTableAlign | null {
  const tblPr = /<w:tblPr>[\s\S]*?<\/w:tblPr>/.exec(tableXml)?.[0] ?? ''
  const value = /<w:jc\b[^>]*w:val="([^"]+)"/.exec(tblPr)?.[1]?.toLowerCase()
  if (value === 'center') return 'center'
  if (value === 'right' || value === 'end') return 'right'
  if (value === 'left' || value === 'start') return 'left'
  return null
}

function docxRowRepeatHeaderOf(rowXml: string): boolean {
  const trPr = /<w:trPr>[\s\S]*?<\/w:trPr>/.exec(rowXml)?.[0] ?? ''
  const tag = /<w:tblHeader\b[^>]*?\/?>/.exec(trPr)?.[0]
  if (!tag) return false
  const value = /w:val="([^"]*)"/.exec(tag)?.[1]?.toLowerCase()
  return !value || !['false', '0', 'off'].includes(value)
}

function docxTableCellPaddingOf(tableXml: string): number | null {
  const tblPr = /<w:tblPr>[\s\S]*?<\/w:tblPr>/.exec(tableXml)?.[0] ?? ''
  const block = /<w:tblCellMar>([\s\S]*?)<\/w:tblCellMar>/.exec(tblPr)?.[1]
  if (!block) return null
  const sideOf = (names: readonly string[]): number | null => {
    for (const name of names) {
      const tag = new RegExp(`<w:${name}\\b[^>]*/>`).exec(block)?.[0]
      if (!tag) continue
      const width = Number(/w:w="(\d+)"/.exec(tag)?.[1])
      return Number.isFinite(width) && width >= 0 ? width : null
    }
    return null
  }
  const top = sideOf(['top'])
  const left = sideOf(['left', 'start'])
  const bottom = sideOf(['bottom'])
  const right = sideOf(['right', 'end'])
  if (top === null || left === null || bottom === null || right === null) return null
  return top === left && left === bottom && bottom === right ? top : null
}

function docxTableBordersOf(tableXml: string): DocxTableBorders | null {
  const tblPr = /<w:tblPr>[\s\S]*?<\/w:tblPr>/.exec(tableXml)?.[0] ?? ''
  const block = /<w:tblBorders>([\s\S]*?)<\/w:tblBorders>/.exec(tblPr)?.[1]
  if (!block) return null
  const sideOf = (name: string): boolean | undefined => {
    const tag = new RegExp(`<w:${name}\\b[^>]*/>`).exec(block)?.[0]
    if (!tag) return undefined
    if (/w:val="(?:nil|none)"/i.test(tag)) return false
    if (/w:val="single"/i.test(tag)) return true
    return undefined
  }
  const top = sideOf('top')
  const right = sideOf('right')
  const bottom = sideOf('bottom')
  const left = sideOf('left')
  const insideH = sideOf('insideH')
  const insideV = sideOf('insideV')
  if (
    top === undefined ||
    right === undefined ||
    bottom === undefined ||
    left === undefined ||
    insideH === undefined ||
    insideV === undefined
  ) {
    return null
  }
  return { top, right, bottom, left, insideH, insideV }
}

function docxCellGridSpanOf(cellXml: string): number {
  const tcPr = /<w:tcPr>[\s\S]*?<\/w:tcPr>/.exec(cellXml)?.[0] ?? ''
  const value = Number(/<w:gridSpan\b[^>]*w:val="(\d+)"/.exec(tcPr)?.[1])
  return Number.isInteger(value) && value > 0 ? value : 1
}

function docxCellVMergeOf(cellXml: string): 'restart' | 'continue' | null {
  const tcPr = /<w:tcPr>[\s\S]*?<\/w:tcPr>/.exec(cellXml)?.[0] ?? ''
  const tag = /<w:vMerge\b[^>]*?\/?>/.exec(tcPr)?.[0]
  if (!tag) return null
  const value = /w:val="([^"]*)"/.exec(tag)?.[1]?.toLowerCase()
  if (value === 'restart') return 'restart'
  if (!value || value === 'continue') return 'continue'
  return null
}

interface MutableDocxTableMerge {
  row: number
  col: number
  rowSpan: number
  colSpan: number
}

function extractDocxTableGrid(table: DocxTableNode): {
  readonly rows: string[][]
  readonly cellStyles: (DocxTableCellStyle | null)[][]
  readonly merges: DocxTableMerge[]
} {
  const rowSpanTotals = table.rows.map((row) =>
    Math.max(
      1,
      row.cells.reduce((sum, cell) => sum + docxCellGridSpanOf(cell.xml), 0),
    ),
  )
  const colCount = Math.max(1, ...rowSpanTotals)
  const rows = Array.from({ length: table.rows.length }, () =>
    Array.from({ length: colCount }, () => ''),
  )
  const cellStyles = Array.from({ length: table.rows.length }, () =>
    Array.from({ length: colCount }, () => null as DocxTableCellStyle | null),
  )
  const merges: MutableDocxTableMerge[] = []
  let activeVertical = new Map<number, MutableDocxTableMerge>()
  table.rows.forEach((rowNode, rowIndex) => {
    let col = 0
    const nextVertical = new Map<number, MutableDocxTableMerge>()
    for (const cell of rowNode.cells) {
      const colSpan = docxCellGridSpanOf(cell.xml)
      const vMerge = docxCellVMergeOf(cell.xml)
      if (vMerge === 'continue') {
        const vertical = activeVertical.get(col)
        if (vertical && vertical.col === col) {
          vertical.rowSpan += 1
          nextVertical.set(col, vertical)
          col += colSpan
          continue
        }
      }
      const text = docxCellText(cell.xml)
      const style = docxCellStyleOf(cell.xml)
      if (col < colCount) {
        rows[rowIndex]![col] = text
        cellStyles[rowIndex]![col] = style
      }
      if (colSpan > 1 || vMerge === 'restart' || vMerge === 'continue') {
        const merge: MutableDocxTableMerge = {
          row: rowIndex,
          col,
          rowSpan: 1,
          colSpan: Math.max(1, colSpan),
        }
        merges.push(merge)
        if (vMerge === 'restart' || vMerge === 'continue') nextVertical.set(col, merge)
      }
      col += colSpan
    }
    activeVertical = nextVertical
  })
  return { rows, cellStyles, merges }
}

function extractDocxTables(xml: string): DocxEditableTable[] {
  const tables: DocxEditableTable[] = []
  for (const table of parseDocxTableNodes(xml)) {
    if (table.rows.length === 0) continue
    const grid = extractDocxTableGrid(table)
    const { rows, cellStyles, merges } = grid
    const colCount = rows[0]?.length ?? 1
    tables.push({
      sourceIndex: tables.length,
      rowCount: rows.length,
      colCount,
      rows,
      cellStyles,
      colWidths: docxTableColWidthsOf(table.xml, colCount),
      rowHeights: table.rows.map((row) => docxRowHeightOf(row.xml)),
      tableAlign: docxTableAlignOf(table.xml),
      repeatHeader: docxRowRepeatHeaderOf(table.rows[0]!.xml),
      cellPadding: docxTableCellPaddingOf(table.xml),
      tableBorders: docxTableBordersOf(table.xml),
      merges: merges.map((merge) => ({ ...merge })),
    })
  }
  return tables
}

function buildDocxCellParagraphXml(templateXml: string, text: string): string {
  const open = /^<w:p(?:\s+[^>]*)?>/.exec(templateXml)?.[0] ?? '<w:p>'
  const pPr = /<w:pPr>[\s\S]*?<\/w:pPr>/.exec(templateXml)?.[0] ?? ''
  const firstRun = /<w:r(?:\s+[^>]*)?>[\s\S]*?<\/w:r>/.exec(templateXml)?.[0] ?? ''
  const rPr = /<w:rPr>[\s\S]*?<\/w:rPr>/.exec(firstRun)?.[0] ?? ''
  const normalized = text.replace(/\r\n?/g, '\n')
  if (!normalized) return `${open}${pPr}</w:p>`
  const pieces = normalized
    .split('\n')
    .map((line) => `<w:t xml:space="preserve">${escapeHtml(line)}</w:t>`)
    .join('<w:br/>')
  return `${open}${pPr}<w:r>${rPr}${pieces}</w:r></w:p>`
}

function setDocxCellText(cellXml: string, text: string): string {
  const open = /^<w:tc(?:\s+[^>]*)?>/.exec(cellXml)?.[0] ?? '<w:tc>'
  const tcPr = /<w:tcPr>[\s\S]*?<\/w:tcPr>/.exec(cellXml)?.[0] ?? ''
  const paragraphs = cellXml.match(/<w:p(?:\s+[^>]*)?(?:\/>|>[\s\S]*?<\/w:p>)/g) ?? []
  const template = paragraphs[0]
  const paragraph = template
    ? buildDocxCellParagraphXml(template, text)
    : buildDocxCellParagraphXml('<w:p></w:p>', text)
  return `${open}${tcPr}${paragraph}</w:tc>`
}

function setDocxParagraphAlign(paragraphXml: string, align: DocxTableCellAlign): string {
  if (/^<w:p(?:\s+[^>]*)?\/>$/.test(paragraphXml)) {
    const open = paragraphXml.replace(/\/>$/, '>')
    return `${open}<w:pPr><w:jc w:val="${align}"/></w:pPr></w:p>`
  }
  const openMatch = /^<w:p(?:\s+[^>]*)?>/.exec(paragraphXml)
  if (!openMatch) return paragraphXml
  const pPrMatch = /<w:pPr>([\s\S]*?)<\/w:pPr>/.exec(paragraphXml)
  const inner = pPrMatch ? removeWordTag(pPrMatch[1]!, 'jc') : ''
  const nextPPr = `<w:pPr>${inner}<w:jc w:val="${align}"/></w:pPr>`
  if (pPrMatch) return paragraphXml.replace(pPrMatch[0], nextPPr)
  return `${openMatch[0]}${nextPPr}${paragraphXml.slice(openMatch[0].length)}`
}

function applyDocxCellMark(cellXml: string, tag: string, enabled: boolean, extra = ''): string {
  return cellXml.replace(/<w:r(?:\s+[^>]*)?>[\s\S]*?<\/w:r>/g, (run) => {
    const rPrMatch = /<w:rPr>([\s\S]*?)<\/w:rPr>/.exec(run)
    if (rPrMatch) {
      const nextRPr = applyMark(rPrMatch[1]!, tag, enabled, extra)
      const nextXml = nextRPr ? `<w:rPr>${nextRPr}</w:rPr>` : ''
      return run.replace(rPrMatch[0], nextXml)
    }
    if (!enabled) return run
    const openMatch = /^<w:r(?:\s+[^>]*)?>/.exec(run)
    if (!openMatch) return run
    return `${openMatch[0]}<w:rPr><w:${tag}${extra}/></w:rPr>${run.slice(openMatch[0].length)}`
  })
}

function applyDocxCellBold(cellXml: string, bold: boolean): string {
  return applyDocxCellMark(cellXml, 'b', bold)
}

function applyDocxCellFontSize(cellXml: string, fontSize: number | null): string {
  const halfPoints = fontSize === null ? null : Math.round(fontSize * 2)
  return cellXml.replace(/<w:r(?:\s+[^>]*)?>[\s\S]*?<\/w:r>/g, (run) => {
    const rPrMatch = /<w:rPr>([\s\S]*?)<\/w:rPr>/.exec(run)
    if (rPrMatch) {
      const cleaned = removeWordTag(removeWordTag(rPrMatch[1]!, 'sz'), 'szCs')
      const nextRPr =
        halfPoints === null
          ? cleaned
          : `${cleaned}<w:sz w:val="${halfPoints}"/><w:szCs w:val="${halfPoints}"/>`
      const nextXml = nextRPr ? `<w:rPr>${nextRPr}</w:rPr>` : ''
      return run.replace(rPrMatch[0], nextXml)
    }
    if (halfPoints === null) return run
    const openMatch = /^<w:r(?:\s+[^>]*)?>/.exec(run)
    if (!openMatch) return run
    return `${openMatch[0]}<w:rPr><w:sz w:val="${halfPoints}"/><w:szCs w:val="${halfPoints}"/></w:rPr>${run.slice(openMatch[0].length)}`
  })
}

function applyDocxCellColor(cellXml: string, color: string | null): string {
  const normalized = color === null ? null : color.toUpperCase()
  return cellXml.replace(/<w:r(?:\s+[^>]*)?>[\s\S]*?<\/w:r>/g, (run) => {
    const rPrMatch = /<w:rPr>([\s\S]*?)<\/w:rPr>/.exec(run)
    if (rPrMatch) {
      const cleaned = removeWordTag(rPrMatch[1]!, 'color')
      const nextRPr = normalized === null ? cleaned : `${cleaned}<w:color w:val="${normalized}"/>`
      const nextXml = nextRPr ? `<w:rPr>${nextRPr}</w:rPr>` : ''
      return run.replace(rPrMatch[0], nextXml)
    }
    if (normalized === null) return run
    const openMatch = /^<w:r(?:\s+[^>]*)?>/.exec(run)
    if (!openMatch) return run
    return `${openMatch[0]}<w:rPr><w:color w:val="${normalized}"/></w:rPr>${run.slice(openMatch[0].length)}`
  })
}

function applyDocxCellShade(cellXml: string, shade: string | null): string {
  const openMatch = /^<w:tc(?:\s+[^>]*)?>/.exec(cellXml)
  if (!openMatch) return cellXml
  const tcPrMatch = /<w:tcPr>([\s\S]*?)<\/w:tcPr>/.exec(cellXml)
  const base = tcPrMatch ? removeWordTag(tcPrMatch[1]!, 'shd') : ''
  const nextInner =
    shade === null
      ? base
      : `${base}<w:shd w:val="clear" w:color="auto" w:fill="${shade.toUpperCase()}"/>`
  const nextPr = nextInner ? `<w:tcPr>${nextInner}</w:tcPr>` : ''
  if (tcPrMatch) return cellXml.replace(tcPrMatch[0], nextPr)
  if (!nextPr) return cellXml
  return `${openMatch[0]}${nextPr}${cellXml.slice(openMatch[0].length)}`
}

function applyDocxCellVertical(cellXml: string, vertical: DocxTableCellVertical | null): string {
  const openMatch = /^<w:tc(?:\s+[^>]*)?>/.exec(cellXml)
  if (!openMatch) return cellXml
  const tcPrMatch = /<w:tcPr>([\s\S]*?)<\/w:tcPr>/.exec(cellXml)
  const base = tcPrMatch ? removeWordTag(tcPrMatch[1]!, 'vAlign') : ''
  const nextInner = vertical === null ? base : `${base}<w:vAlign w:val="${vertical}"/>`
  const nextPr = nextInner ? `<w:tcPr>${nextInner}</w:tcPr>` : ''
  if (tcPrMatch) return cellXml.replace(tcPrMatch[0], nextPr)
  if (!nextPr) return cellXml
  return `${openMatch[0]}${nextPr}${cellXml.slice(openMatch[0].length)}`
}

function docxBorderTag(side: string, enabled: boolean): string {
  return enabled
    ? `<w:${side} w:val="single" w:sz="4" w:space="0" w:color="000000"/>`
    : `<w:${side} w:val="nil"/>`
}

function applyDocxCellBorders(cellXml: string, borders: DocxTableCellBorders | null): string {
  const openMatch = /^<w:tc(?:\s+[^>]*)?>/.exec(cellXml)
  if (!openMatch) return cellXml
  const tcPrMatch = /<w:tcPr>([\s\S]*?)<\/w:tcPr>/.exec(cellXml)
  const base = tcPrMatch ? removeWordTag(tcPrMatch[1]!, 'tcBorders') : ''
  let nextInner = base
  if (borders !== null) {
    const borderXml = `<w:tcBorders>${docxBorderTag('top', borders.top)}${docxBorderTag(
      'left',
      borders.left,
    )}${docxBorderTag('bottom', borders.bottom)}${docxBorderTag('right', borders.right)}</w:tcBorders>`
    const insertAt = base.search(
      /<w:(?:shd|noWrap|tcMar|textDirection|tcFitText|vAlign|hideMark)\b/,
    )
    nextInner =
      insertAt >= 0
        ? `${base.slice(0, insertAt)}${borderXml}${base.slice(insertAt)}`
        : `${base}${borderXml}`
  }
  const nextPr = nextInner ? `<w:tcPr>${nextInner}</w:tcPr>` : ''
  if (tcPrMatch) return cellXml.replace(tcPrMatch[0], nextPr)
  if (!nextPr) return cellXml
  return `${openMatch[0]}${nextPr}${cellXml.slice(openMatch[0].length)}`
}

function applyDocxCellStyle(cellXml: string, style: DocxTableCellStyle): string {
  let next = cellXml
  if (style.align) {
    next = next.replace(/<w:p(?:\s+[^>]*)?(?:\/>|>[\s\S]*?<\/w:p>)/g, (paragraph) =>
      setDocxParagraphAlign(paragraph, style.align!),
    )
  }
  if (style.bold !== undefined) next = applyDocxCellBold(next, style.bold)
  if (style.italic !== undefined) next = applyDocxCellMark(next, 'i', style.italic)
  if (style.underline !== undefined)
    next = applyDocxCellMark(next, 'u', style.underline, ' w:val="single"')
  if (style.strike !== undefined) next = applyDocxCellMark(next, 'strike', style.strike)
  if (style.fontSize !== undefined) next = applyDocxCellFontSize(next, style.fontSize)
  if (style.color !== undefined) next = applyDocxCellColor(next, style.color)
  if (style.shade !== undefined) next = applyDocxCellShade(next, style.shade)
  if (style.vertical !== undefined) next = applyDocxCellVertical(next, style.vertical)
  if (style.borders !== undefined) next = applyDocxCellBorders(next, style.borders)
  return next
}

function applyDocxCellWidth(cellXml: string, width: number): string {
  const openMatch = /^<w:tc(?:\s+[^>]*)?>/.exec(cellXml)
  if (!openMatch) return cellXml
  const tcPrMatch = /<w:tcPr>([\s\S]*?)<\/w:tcPr>/.exec(cellXml)
  const base = tcPrMatch ? removeWordTag(tcPrMatch[1]!, 'tcW') : ''
  const nextInner = `<w:tcW w:w="${width}" w:type="dxa"/>${base}`
  const nextPr = `<w:tcPr>${nextInner}</w:tcPr>`
  if (tcPrMatch) return cellXml.replace(tcPrMatch[0], nextPr)
  return `${openMatch[0]}${nextPr}${cellXml.slice(openMatch[0].length)}`
}

function applyDocxRowHeight(rowXml: string, height: number | null): string {
  const openMatch = /^<w:tr(?:\s+[^>]*)?>/.exec(rowXml)
  if (!openMatch) return rowXml
  const trPrMatch = /<w:trPr>([\s\S]*?)<\/w:trPr>/.exec(rowXml)
  const base = trPrMatch ? removeWordTag(trPrMatch[1]!, 'trHeight') : ''
  let inner = base
  if (height !== null) {
    const trHeight = `<w:trHeight w:val="${height}" w:hRule="atLeast"/>`
    const insertAt = base.search(/<w:(?:tblHeader|tblCellSpacing|jc|hidden|ins|del|trPrChange)\b/)
    inner =
      insertAt >= 0
        ? `${base.slice(0, insertAt)}${trHeight}${base.slice(insertAt)}`
        : `${base}${trHeight}`
  }
  const nextPr = inner ? `<w:trPr>${inner}</w:trPr>` : ''
  if (trPrMatch) return rowXml.replace(trPrMatch[0], nextPr)
  if (!nextPr) return rowXml
  return `${openMatch[0]}${nextPr}${rowXml.slice(openMatch[0].length)}`
}

function applyDocxTableAlign(prefix: string, align: DocxTableAlign | null | undefined): string {
  if (align === undefined) return prefix
  const match = /<w:tblPr>([\s\S]*?)<\/w:tblPr>/.exec(prefix)
  const base = match ? removeWordTag(match[1]!, 'jc') : ''
  const jc = align ? `<w:jc w:val="${align}"/>` : ''
  let inner = base
  if (jc) {
    const insertAt = base.search(
      /<w:(?:tblCellSpacing|tblInd|tblBorders|shd|tblLayout|tblCellMar|tblLook|tblCaption|tblDescription)\b/,
    )
    inner =
      insertAt >= 0 ? `${base.slice(0, insertAt)}${jc}${base.slice(insertAt)}` : `${base}${jc}`
  }
  const nextPr = inner ? `<w:tblPr>${inner}</w:tblPr>` : ''
  if (match) return prefix.replace(match[0], nextPr)
  if (!nextPr) return prefix
  return `${nextPr}${prefix}`
}

function applyDocxTableBorders(
  prefix: string,
  borders: DocxTableBorders | null | undefined,
): string {
  if (borders === undefined) return prefix
  const match = /<w:tblPr>([\s\S]*?)<\/w:tblPr>/.exec(prefix)
  const base = match ? removeWordTag(match[1]!, 'tblBorders') : ''
  let inner = base
  if (borders !== null) {
    const borderXml = `<w:tblBorders>${docxBorderTag('top', borders.top)}${docxBorderTag(
      'left',
      borders.left,
    )}${docxBorderTag('bottom', borders.bottom)}${docxBorderTag(
      'right',
      borders.right,
    )}${docxBorderTag('insideH', borders.insideH)}${docxBorderTag(
      'insideV',
      borders.insideV,
    )}</w:tblBorders>`
    const insertAt = base.search(
      /<w:(?:shd|tblLayout|tblCellMar|tblLook|tblCaption|tblDescription)\b/,
    )
    inner =
      insertAt >= 0
        ? `${base.slice(0, insertAt)}${borderXml}${base.slice(insertAt)}`
        : `${base}${borderXml}`
  }
  const nextPr = inner ? `<w:tblPr>${inner}</w:tblPr>` : ''
  if (match) return prefix.replace(match[0], nextPr)
  if (!nextPr) return prefix
  return `${nextPr}${prefix}`
}

function applyDocxTableCellPadding(prefix: string, padding: number | null | undefined): string {
  if (padding === undefined) return prefix
  const match = /<w:tblPr>([\s\S]*?)<\/w:tblPr>/.exec(prefix)
  const base = match ? removeWordTag(match[1]!, 'tblCellMar') : ''
  let inner = base
  if (padding !== null) {
    const marXml = `<w:tblCellMar><w:top w:w="${padding}" w:type="dxa"/><w:left w:w="${padding}" w:type="dxa"/><w:bottom w:w="${padding}" w:type="dxa"/><w:right w:w="${padding}" w:type="dxa"/></w:tblCellMar>`
    const insertAt = base.search(/<w:(?:tblLook|tblCaption|tblDescription)\b/)
    inner =
      insertAt >= 0
        ? `${base.slice(0, insertAt)}${marXml}${base.slice(insertAt)}`
        : `${base}${marXml}`
  }
  const nextPr = inner ? `<w:tblPr>${inner}</w:tblPr>` : ''
  if (match) return prefix.replace(match[0], nextPr)
  if (!nextPr) return prefix
  return `${nextPr}${prefix}`
}

function applyDocxRowRepeatHeader(rowXml: string, repeat: boolean | undefined): string {
  if (repeat === undefined) return rowXml
  const openMatch = /^<w:tr(?:\s[^>]*)?>/.exec(rowXml)
  if (!openMatch) return rowXml
  const trPrMatch = /<w:trPr>([\s\S]*?)<\/w:trPr>/.exec(rowXml)
  const base = trPrMatch ? removeWordTag(trPrMatch[1]!, 'tblHeader') : ''
  let inner = base
  if (repeat) {
    const header = '<w:tblHeader/>'
    const insertAt = base.search(/<w:(?:tblCellSpacing|jc|hidden|ins|del|trPrChange)\b/)
    inner =
      insertAt >= 0
        ? `${base.slice(0, insertAt)}${header}${base.slice(insertAt)}`
        : `${base}${header}`
  }
  const nextPr = inner ? `<w:trPr>${inner}</w:trPr>` : ''
  if (trPrMatch) return rowXml.replace(trPrMatch[0], nextPr)
  if (!nextPr) return rowXml
  return `${openMatch[0]}${nextPr}${rowXml.slice(openMatch[0].length)}`
}

function updateDocxTableGrid(
  prefix: string,
  colOrigins: readonly (number | null)[],
  colWidths?: readonly (number | null)[],
): string {
  const gridMatch = /<w:tblGrid>([\s\S]*?)<\/w:tblGrid>/.exec(prefix)
  if (!gridMatch) return prefix
  const current: string[] = gridMatch[1]!.match(/<w:gridCol\b[^>]*\/>/g) ?? []
  if (current.length === 0) return prefix
  let previous: string | undefined
  const next = colOrigins.map((origin, index) => {
    const width = colWidths?.[index]
    if (typeof width === 'number' && width > 0) {
      previous = `<w:gridCol w:w="${width}"/>`
      return previous
    }
    if (origin !== null && origin < current.length) {
      previous = current[origin]!
      return previous
    }
    if (previous) return previous
    const following = colOrigins
      .slice(index + 1)
      .find((value): value is number => value !== null && value < current.length)
    const fallback = following !== undefined ? current[following]! : current[0]!
    previous = fallback
    return fallback
  })
  const rebuilt = `<w:tblGrid>${next.join('')}</w:tblGrid>`
  return `${prefix.slice(0, gridMatch.index)}${rebuilt}${prefix.slice(gridMatch.index + gridMatch[0].length)}`
}

function nearestRowOrigin(
  rowOrigins: readonly (number | null)[],
  index: number,
  rowCount: number,
): number {
  let distance = 1
  while (index - distance >= 0 || index + distance < rowOrigins.length) {
    const after = index + distance
    if (after < rowOrigins.length) {
      const origin = rowOrigins[after]
      if (origin !== null && origin !== undefined && origin < rowCount) return origin
    }
    const before = index - distance
    if (before >= 0) {
      const origin = rowOrigins[before]
      if (origin !== null && origin !== undefined && origin < rowCount) return origin
    }
    distance += 1
  }
  return 0
}

function templateCellXmlForColumn(
  rowCells: readonly { readonly xml: string }[],
  colOrigins: readonly (number | null)[],
  colIndex: number,
): string | null {
  const direct = colOrigins[colIndex]
  if (direct !== null && direct !== undefined && direct < rowCells.length) {
    return rowCells[direct]!.xml
  }
  let distance = 1
  while (colIndex - distance >= 0 || colIndex + distance < colOrigins.length) {
    const before = colIndex - distance
    if (before >= 0) {
      const origin = colOrigins[before]
      if (origin !== null && origin !== undefined && origin < rowCells.length) {
        return rowCells[origin]!.xml
      }
    }
    const after = colIndex + distance
    if (after < colOrigins.length) {
      const origin = colOrigins[after]
      if (origin !== null && origin !== undefined && origin < rowCells.length) {
        return rowCells[origin]!.xml
      }
    }
    distance += 1
  }
  return rowCells[rowCells.length - 1]?.xml ?? rowCells[0]?.xml ?? null
}

function applyDocxCellMerge(
  cellXml: string,
  colSpan: number,
  vMerge: 'restart' | 'continue' | null,
): string {
  const open = /^<w:tc(?:\s[^>]*)?>/.exec(cellXml)
  if (!open) return cellXml
  const tcPrMatch = /<w:tcPr>([\s\S]*?)<\/w:tcPr>/.exec(cellXml)
  let inner = tcPrMatch ? tcPrMatch[1]! : ''
  inner = removeWordTag(removeWordTag(inner, 'gridSpan'), 'vMerge')
  if (colSpan > 1) inner += `<w:gridSpan w:val="${colSpan}"/>`
  if (vMerge === 'restart') inner += '<w:vMerge w:val="restart"/>'
  else if (vMerge === 'continue') inner += '<w:vMerge/>'
  const nextTcPr = inner ? `<w:tcPr>${inner}</w:tcPr>` : ''
  if (tcPrMatch) return cellXml.replace(tcPrMatch[0], nextTcPr)
  return `${open[0]}${nextTcPr}${cellXml.slice(open[0].length)}`
}

function docxPhysicalCellIndexAtGrid(
  cells: readonly { readonly xml: string }[],
  gridCol: number,
): number | null {
  let col = 0
  for (let index = 0; index < cells.length; index += 1) {
    if (col === gridCol) return index
    if (col > gridCol) return null
    col += docxCellGridSpanOf(cells[index]!.xml)
  }
  return null
}

function transformDocxTableXml(
  tableXml: string,
  targetRows: readonly (readonly string[])[],
  rowOriginsInput?: readonly (number | null)[],
  colOriginsInput?: readonly (number | null)[],
  cellStyles?: readonly (readonly (DocxTableCellStyle | null | undefined)[] | undefined)[],
  colWidths?: readonly (number | null)[],
  rowHeights?: readonly (number | null)[],
  tableAlign?: DocxTableAlign | null,
  repeatHeader?: boolean,
  cellPadding?: number | null,
  tableBorders?: DocxTableBorders | null,
  merges?: readonly DocxTableMerge[],
): string | null {
  const openMatch = /^<w:tbl(?:\s[^>]*)?>/.exec(tableXml)
  const closeIndex = tableXml.lastIndexOf('</w:tbl>')
  if (!openMatch || closeIndex < 0) return null
  const nodes = parseDocxRowNodes(tableXml, 0)
  if (nodes.length === 0) return null
  const targetRowCount = targetRows.length
  const targetCols = targetRows[0]?.length ?? 0
  if (targetRowCount === 0 || targetCols === 0) return null
  if (targetRows.some((row) => row.length !== targetCols)) return null
  const originalMaxCols = Math.max(0, ...nodes.map((row) => row.cells.length))
  if (originalMaxCols === 0) return null

  const rowOrigins =
    rowOriginsInput ??
    Array.from({ length: targetRowCount }, (_, index) => (index < nodes.length ? index : null))
  const colOrigins =
    colOriginsInput ??
    Array.from({ length: targetCols }, (_, index) => (index < originalMaxCols ? index : null))
  if (rowOrigins.length !== targetRowCount || colOrigins.length !== targetCols) return null
  if (
    rowOrigins.some(
      (origin) =>
        origin !== null && (!Number.isInteger(origin) || origin < 0 || origin >= nodes.length),
    )
  ) {
    return null
  }
  if (
    colOrigins.some(
      (origin) =>
        origin !== null && (!Number.isInteger(origin) || origin < 0 || origin >= originalMaxCols),
    )
  ) {
    return null
  }

  const mergeAnchors = merges ?? []
  const mergeCoverAt = (row: number, col: number): DocxTableMerge | undefined =>
    mergeAnchors.find(
      (merge) =>
        row >= merge.row &&
        row < merge.row + merge.rowSpan &&
        col >= merge.col &&
        col < merge.col + merge.colSpan,
    )

  const firstRow = nodes[0]!
  const lastRow = nodes[nodes.length - 1]!
  let prefix = updateDocxTableGrid(
    tableXml.slice(openMatch[0].length, firstRow.start),
    colOrigins,
    colWidths,
  )
  prefix = applyDocxTableAlign(prefix, tableAlign)
  prefix = applyDocxTableBorders(prefix, tableBorders)
  prefix = applyDocxTableCellPadding(prefix, cellPadding)
  const suffix = tableXml.slice(lastRow.end, closeIndex)
  const rebuiltRows: string[] = []

  for (let rowIndex = 0; rowIndex < targetRowCount; rowIndex += 1) {
    const origin = rowOrigins[rowIndex]!
    const targetRow = targetRows[rowIndex]!
    if (origin !== null) {
      const row = nodes[origin]!
      if (row.cells.length === 0) return null
      const firstCell = row.cells[0]!
      const lastCell = row.cells[row.cells.length - 1]!
      const rowPrefix = row.xml.slice(0, firstCell.start)
      const rowSuffix = row.xml.slice(lastCell.end)
      const cells: string[] = []
      let col = 0
      while (col < targetCols) {
        const cover = mergeCoverAt(rowIndex, col)
        if (cover && !(cover.row === rowIndex && cover.col === col)) {
          if (cover.row < rowIndex && cover.col === col) {
            const colOrigin = colOrigins[col]!
            let templateXml: string | null = null
            if (colOrigin !== null) {
              const physical = docxPhysicalCellIndexAtGrid(row.cells, colOrigin)
              if (physical !== null) templateXml = row.cells[physical]?.xml ?? null
            }
            if (!templateXml) templateXml = templateCellXmlForColumn(row.cells, colOrigins, col)
            if (!templateXml) return null
            let nextCell = setDocxCellText(templateXml, '')
            const style = cellStyles?.[rowIndex]?.[col] ?? null
            if (style) nextCell = applyDocxCellStyle(nextCell, style)
            nextCell = applyDocxCellMerge(nextCell, cover.colSpan, 'continue')
            cells.push(nextCell)
            col = cover.col + cover.colSpan
            continue
          }
          col += 1
          continue
        }
        const colOrigin = colOrigins[col]!
        const targetText = targetRow[col] ?? ''
        const style = cellStyles?.[rowIndex]?.[col] ?? null
        let nextCell: string
        let matchedCellXml: string | null = null
        if (colOrigin !== null) {
          const physical = docxPhysicalCellIndexAtGrid(row.cells, colOrigin)
          if (physical !== null) matchedCellXml = row.cells[physical]!.xml
        }
        if (matchedCellXml !== null) {
          nextCell =
            targetText === docxCellText(matchedCellXml)
              ? matchedCellXml
              : setDocxCellText(matchedCellXml, targetText)
        } else {
          const templateXml = templateCellXmlForColumn(row.cells, colOrigins, col)
          if (!templateXml) return null
          nextCell = setDocxCellText(templateXml, targetText)
        }
        const colWidth = colWidths?.[col]
        if (typeof colWidth === 'number' && colWidth > 0) {
          nextCell = applyDocxCellWidth(nextCell, colWidth)
        }
        if (style) nextCell = applyDocxCellStyle(nextCell, style)
        if (merges !== undefined && !cover) nextCell = applyDocxCellMerge(nextCell, 1, null)
        if (cover) {
          nextCell = applyDocxCellMerge(
            nextCell,
            cover.colSpan,
            cover.rowSpan > 1 ? 'restart' : null,
          )
        }
        cells.push(nextCell)
        col += cover ? cover.colSpan : 1
      }
      const rebuiltRow = `${rowPrefix}${cells.join('')}${rowSuffix}`
      rebuiltRows.push(
        rowHeights ? applyDocxRowHeight(rebuiltRow, rowHeights[rowIndex] ?? null) : rebuiltRow,
      )
      continue
    }

    const templateRow = nodes[nearestRowOrigin(rowOrigins, rowIndex, nodes.length)]!
    if (templateRow.cells.length === 0) return null
    const firstCell = templateRow.cells[0]!
    const lastCell = templateRow.cells[templateRow.cells.length - 1]!
    const rowPrefix = templateRow.xml.slice(0, firstCell.start)
    const rowSuffix = templateRow.xml.slice(lastCell.end)
    const cells: string[] = []
    let col = 0
    while (col < targetCols) {
      const cover = mergeCoverAt(rowIndex, col)
      if (cover && !(cover.row === rowIndex && cover.col === col)) {
        if (cover.row < rowIndex && cover.col === col) {
          const templateXml = templateCellXmlForColumn(templateRow.cells, colOrigins, col)
          if (!templateXml) return null
          let nextCell = setDocxCellText(templateXml, '')
          nextCell = applyDocxCellMerge(nextCell, cover.colSpan, 'continue')
          cells.push(nextCell)
          col = cover.col + cover.colSpan
          continue
        }
        col += 1
        continue
      }
      const templateXml = templateCellXmlForColumn(templateRow.cells, colOrigins, col)
      if (!templateXml) return null
      const style = cellStyles?.[rowIndex]?.[col] ?? null
      let nextCell = setDocxCellText(templateXml, targetRow[col] ?? '')
      const colWidth = colWidths?.[col]
      if (typeof colWidth === 'number' && colWidth > 0) {
        nextCell = applyDocxCellWidth(nextCell, colWidth)
      }
      if (style) nextCell = applyDocxCellStyle(nextCell, style)
      if (merges !== undefined && !cover) nextCell = applyDocxCellMerge(nextCell, 1, null)
      if (cover) {
        nextCell = applyDocxCellMerge(nextCell, cover.colSpan, cover.rowSpan > 1 ? 'restart' : null)
      }
      cells.push(nextCell)
      col += cover ? cover.colSpan : 1
    }
    const rebuiltRow = `${rowPrefix}${cells.join('')}${rowSuffix}`
    rebuiltRows.push(
      rowHeights ? applyDocxRowHeight(rebuiltRow, rowHeights[rowIndex] ?? null) : rebuiltRow,
    )
  }

  if (rebuiltRows.length > 0 && repeatHeader !== undefined) {
    rebuiltRows[0] = applyDocxRowRepeatHeader(rebuiltRows[0]!, repeatHeader)
  }
  const next =
    tableXml.slice(0, openMatch[0].length) + prefix + rebuiltRows.join('') + suffix + '</w:tbl>'
  return next
}

function validTableOrigins(
  origins: readonly (number | null)[] | undefined,
  length: number,
): boolean {
  if (origins === undefined) return true
  if (!Array.isArray(origins) || origins.length !== length) return false
  return origins.every(
    (origin) =>
      origin === null || (typeof origin === 'number' && Number.isInteger(origin) && origin >= 0),
  )
}

function validTableMerges(
  merges: readonly DocxTableMerge[] | undefined,
  rowCount: number,
  colCount: number,
): boolean {
  if (merges === undefined) return true
  if (!Array.isArray(merges)) return false
  const occupied = new Set<string>()
  for (const merge of merges) {
    if (!merge || typeof merge !== 'object' || Array.isArray(merge)) return false
    if (
      !Number.isInteger(merge.row) ||
      !Number.isInteger(merge.col) ||
      !Number.isInteger(merge.rowSpan) ||
      !Number.isInteger(merge.colSpan)
    ) {
      return false
    }
    if (
      merge.row < 0 ||
      merge.col < 0 ||
      merge.rowSpan < 1 ||
      merge.colSpan < 1 ||
      merge.row + merge.rowSpan > rowCount ||
      merge.col + merge.colSpan > colCount ||
      (merge.rowSpan === 1 && merge.colSpan === 1)
    ) {
      return false
    }
    for (let row = merge.row; row < merge.row + merge.rowSpan; row += 1) {
      for (let col = merge.col; col < merge.col + merge.colSpan; col += 1) {
        const key = `${row}:${col}`
        if (occupied.has(key)) return false
        occupied.add(key)
      }
    }
  }
  return true
}

function validTableSizes(sizes: readonly (number | null)[] | undefined, length: number): boolean {
  if (sizes === undefined) return true
  if (!Array.isArray(sizes) || sizes.length !== length) return false
  return sizes.every(
    (size) =>
      size === null ||
      (typeof size === 'number' && Number.isInteger(size) && size >= 1 && size <= 100000),
  )
}

function validTableCellStyles(
  styles: readonly (readonly (DocxTableCellStyle | null | undefined)[] | undefined)[] | undefined,
  rowCount: number,
  colCount: number,
): boolean {
  if (styles === undefined) return true
  if (!Array.isArray(styles) || styles.length !== rowCount) return false
  return styles.every((row) => {
    if (row === undefined) return true
    if (!Array.isArray(row) || row.length !== colCount) return false
    return row.every((style) => {
      if (style === null || style === undefined) return true
      if (typeof style !== 'object' || Array.isArray(style)) return false
      if (
        style.align !== undefined &&
        style.align !== 'left' &&
        style.align !== 'center' &&
        style.align !== 'right'
      ) {
        return false
      }
      if (style.bold !== undefined && typeof style.bold !== 'boolean') return false
      if (style.italic !== undefined && typeof style.italic !== 'boolean') return false
      if (style.underline !== undefined && typeof style.underline !== 'boolean') return false
      if (style.strike !== undefined && typeof style.strike !== 'boolean') return false
      if (
        style.fontSize !== undefined &&
        style.fontSize !== null &&
        (typeof style.fontSize !== 'number' ||
          !Number.isFinite(style.fontSize) ||
          style.fontSize < 6 ||
          style.fontSize > 96)
      ) {
        return false
      }
      if (
        style.color !== undefined &&
        style.color !== null &&
        (typeof style.color !== 'string' || !/^[0-9A-Fa-f]{6}$/.test(style.color))
      ) {
        return false
      }
      if (
        style.shade !== undefined &&
        style.shade !== null &&
        (typeof style.shade !== 'string' || !/^[0-9A-Fa-f]{6}$/.test(style.shade))
      ) {
        return false
      }
      if (
        style.vertical !== undefined &&
        style.vertical !== null &&
        style.vertical !== 'top' &&
        style.vertical !== 'center' &&
        style.vertical !== 'bottom'
      ) {
        return false
      }
      if (style.borders !== undefined && style.borders !== null) {
        if (typeof style.borders !== 'object' || Array.isArray(style.borders)) return false
        if (
          typeof style.borders.top !== 'boolean' ||
          typeof style.borders.right !== 'boolean' ||
          typeof style.borders.bottom !== 'boolean' ||
          typeof style.borders.left !== 'boolean'
        ) {
          return false
        }
      }
      return true
    })
  })
}

/** 仅改写 Word 文档中的表格（单元格内容与任意位置行/列增删），其他正文结构原样保留。 */
export async function patchDocxTables(
  data: Uint8Array,
  patch: DocxTablePatch,
): Promise<DocxPatchResult> {
  const edits = patch.tables ?? []
  const appendTable = patch.appendTable
  if (edits.length === 0 && !appendTable) {
    return {
      bytes: data,
      changedTables: 0,
      replacedParagraphs: 0,
      insertedParagraphs: 0,
      deletedParagraphs: 0,
    }
  }
  if (
    appendTable &&
    (!Number.isInteger(appendTable.rows) ||
      !Number.isInteger(appendTable.cols) ||
      appendTable.rows < 1 ||
      appendTable.rows > 200 ||
      appendTable.cols < 1 ||
      appendTable.cols > 100)
  ) {
    return { bytes: null, reason: 'table-invalid' }
  }
  const loaded = await loadDocumentXml(data)
  if ('reason' in loaded) return { bytes: null, reason: loaded.reason }
  const { zip, xml } = loaded
  const regions = documentTableRegions(xml)
  const seen = new Set<number>()
  for (const edit of edits) {
    if (
      !Number.isInteger(edit.tableIndex) ||
      edit.tableIndex < 0 ||
      edit.tableIndex >= regions.length ||
      seen.has(edit.tableIndex)
    ) {
      return { bytes: null, reason: 'table-missing' }
    }
    seen.add(edit.tableIndex)
    const rows = edit.rows
    if (!Array.isArray(rows) || rows.length === 0 || rows.length > 200) {
      return { bytes: null, reason: 'table-invalid' }
    }
    const cols = rows[0]?.length ?? 0
    if (
      cols === 0 ||
      cols > 100 ||
      rows.some(
        (row) =>
          !Array.isArray(row) ||
          row.length !== cols ||
          row.some((cell) => typeof cell !== 'string'),
      )
    ) {
      return { bytes: null, reason: 'table-invalid' }
    }
    if (
      !validTableOrigins(edit.rowOrigins, rows.length) ||
      !validTableOrigins(edit.colOrigins, cols)
    ) {
      return { bytes: null, reason: 'table-invalid' }
    }
    if (!validTableCellStyles(edit.cellStyles, rows.length, cols)) {
      return { bytes: null, reason: 'table-invalid' }
    }
    if (!validTableSizes(edit.colWidths, cols) || !validTableSizes(edit.rowHeights, rows.length)) {
      return { bytes: null, reason: 'table-invalid' }
    }
    if (!validTableMerges(edit.merges, rows.length, cols)) {
      return { bytes: null, reason: 'table-invalid' }
    }
    if (
      edit.tableAlign !== undefined &&
      edit.tableAlign !== null &&
      edit.tableAlign !== 'left' &&
      edit.tableAlign !== 'center' &&
      edit.tableAlign !== 'right'
    ) {
      return { bytes: null, reason: 'table-invalid' }
    }
    if (edit.repeatHeader !== undefined && typeof edit.repeatHeader !== 'boolean') {
      return { bytes: null, reason: 'table-invalid' }
    }
    if (
      edit.cellPadding !== undefined &&
      edit.cellPadding !== null &&
      (typeof edit.cellPadding !== 'number' ||
        !Number.isInteger(edit.cellPadding) ||
        edit.cellPadding < 0 ||
        edit.cellPadding > 100000)
    ) {
      return { bytes: null, reason: 'table-invalid' }
    }
    if (edit.tableBorders !== undefined && edit.tableBorders !== null) {
      if (typeof edit.tableBorders !== 'object' || Array.isArray(edit.tableBorders)) {
        return { bytes: null, reason: 'table-invalid' }
      }
      const borders = edit.tableBorders
      if (
        typeof borders.top !== 'boolean' ||
        typeof borders.right !== 'boolean' ||
        typeof borders.bottom !== 'boolean' ||
        typeof borders.left !== 'boolean' ||
        typeof borders.insideH !== 'boolean' ||
        typeof borders.insideV !== 'boolean'
      ) {
        return { bytes: null, reason: 'table-invalid' }
      }
    }
  }

  let nextXml = xml
  let changedTables = 0
  const sorted = [...edits].sort((a, b) => b.tableIndex - a.tableIndex)
  for (const edit of sorted) {
    const region = regions[edit.tableIndex]!
    const tableXml = nextXml.slice(region.start, region.end)
    const nextTable = transformDocxTableXml(
      tableXml,
      edit.rows,
      edit.rowOrigins,
      edit.colOrigins,
      edit.cellStyles,
      edit.colWidths,
      edit.rowHeights,
      edit.tableAlign,
      edit.repeatHeader,
      edit.cellPadding,
      edit.tableBorders,
      edit.merges,
    )
    if (nextTable === null) return { bytes: null, reason: 'table-invalid' }
    if (nextTable === tableXml) continue
    nextXml = `${nextXml.slice(0, region.start)}${nextTable}${nextXml.slice(region.end)}`
    changedTables += 1
  }
  let appended = false
  if (appendTable) {
    const tableXml = buildBlankDocxTableXml(appendTable.rows, appendTable.cols)
    const bodyClose = nextXml.lastIndexOf('</w:body>')
    if (bodyClose < 0) return { bytes: null, reason: 'table-invalid' }
    const sectStart = nextXml.lastIndexOf('<w:sectPr', bodyClose)
    const insertAt = sectStart > 0 ? sectStart : bodyClose
    nextXml = `${nextXml.slice(0, insertAt)}${tableXml}${nextXml.slice(insertAt)}`
    appended = true
  }
  if (changedTables === 0 && !appended) {
    return {
      bytes: data,
      changedTables: 0,
      replacedParagraphs: 0,
      insertedParagraphs: 0,
      deletedParagraphs: 0,
    }
  }
  try {
    zip.file('word/document.xml', nextXml)
    const bytes = await zip.generateAsync({ type: 'uint8array', compression: 'DEFLATE' })
    return {
      bytes,
      changedTables,
      replacedParagraphs: 0,
      insertedParagraphs: 0,
      deletedParagraphs: 0,
    }
  } catch {
    return { bytes: null, reason: 'zip-failed' }
  }
}

interface ParagraphBuilderItem {
  readonly text: string
}

/**
 * 按段落对齐结果写回 document.xml：原实现（纯文本替换）与富文本编辑共用这一份
 * 校验、hunk 对齐与 zip 重组逻辑，避免两套写回算法漂移。
 */
async function patchDocxParagraphItems<T extends ParagraphBuilderItem>(
  data: Uint8Array,
  originalText: string,
  items: readonly T[],
  buildReplacement: (templateXml: string, item: T) => string | null,
  options?: {
    /** 文本没变但格式变了的段落也要重建（纯格式修改在纯文本 diff 里没有 hunk）。 */
    readonly rebuildEqual?: (oldIndex: number, item: T, newIndex: number) => boolean
    /** 修订模式：把改动的旧段落标为删除、新段落标为插入，而不是直接覆盖。 */
    readonly trackChanges?: { readonly author: string; readonly date: string }
  },
): Promise<DocxPatchResult> {
  const trackChanges = options?.trackChanges
  let nextRevisionId = 8100
  const nextRevisionMark = (): { id: number; author: string; date: string } => {
    nextRevisionId += 1
    return {
      id: nextRevisionId,
      author: trackChanges?.author ?? 'IHUI 用户',
      date: trackChanges?.date ?? new Date().toISOString(),
    }
  }
  const markInserted = (xml: string): string =>
    trackChanges ? markDocxParagraphInserted(xml, nextRevisionMark()) : xml
  const markDeleted = (xml: string): string =>
    trackChanges ? markDocxParagraphDeleted(xml, nextRevisionMark()) : ''
  const loaded = await loadDocumentXml(data)
  if ('reason' in loaded) return { bytes: null, reason: loaded.reason }
  const { zip, xml } = loaded

  // 文本框内部段落由 maskDocxTextboxes 屏蔽，正文写回时保持文本框内容原样。

  const docParagraphs = parseParagraphs(xml).filter((node) => node.text.trim().length > 0)
  const originalLines = nonEmptyLines(originalText)
  const mergedLines = items.map((item) => item.text).filter((line) => line.trim().length > 0)

  if (docParagraphs.length === 0 || mergedLines.length === 0) {
    return { bytes: null, reason: 'empty-document' }
  }
  if (docParagraphs.length !== originalLines.length) {
    return { bytes: null, reason: 'layout-mismatch' }
  }
  for (let index = 0; index < docParagraphs.length; index += 1) {
    if (docParagraphs[index]!.text.trim() !== originalLines[index]!.trim()) {
      return { bytes: null, reason: 'layout-mismatch' }
    }
  }

  // items 与 mergedLines 一一对应（parser 已滤掉空段）；按新行号取回对应的编辑块。
  const nonEmptyItems = items.filter((item) => item.text.trim().length > 0)
  const diff = computeHunkDiff(originalLines.join('\n'), mergedLines.join('\n'))
  const equalPairs: Array<[number, number]> = []
  for (const row of diff.rows) {
    if (row.op === 'equal' && row.oldNum !== undefined && row.newNum !== undefined) {
      equalPairs.push([row.oldNum - 1, row.newNum - 1])
    }
  }
  const forcedPairs = options?.rebuildEqual
    ? equalPairs.filter(([oldIndex, newIndex]) => {
        const item = nonEmptyItems[newIndex]
        return !!item && options.rebuildEqual!(oldIndex, item, newIndex)
      })
    : []
  if (diff.hunks.length === 0 && forcedPairs.length === 0) {
    return {
      bytes: data,
      replacedParagraphs: 0,
      insertedParagraphs: 0,
      deletedParagraphs: 0,
    }
  }

  const finalXml = new Array<string | null>(docParagraphs.length).fill(null)
  const after: string[][] = docParagraphs.map(() => [])
  const before: string[] = []
  let replaced = 0
  let inserted = 0
  let deleted = 0

  for (const hunk of diff.hunks) {
    const oldCount = hunk.oldEnd - hunk.oldStart
    const newStart = Math.max(0, hunk.newStartLine - 1)
    const newLines = hunk.newLines.map((line) => line.text)
    const pairCount = Math.min(oldCount, newLines.length)

    for (let offset = 0; offset < pairCount; offset += 1) {
      const node = docParagraphs[hunk.oldStart + offset]
      const item = nonEmptyItems[newStart + offset]
      if (!node || !item) return { bytes: null, reason: 'layout-mismatch' }
      const next = buildReplacement(node.xml, item)
      if (next === null) return { bytes: null, reason: 'layout-mismatch' }
      finalXml[hunk.oldStart + offset] = trackChanges
        ? markDeleted(node.xml) + markInserted(next)
        : next
      replaced += 1
    }

    for (let offset = pairCount; offset < oldCount; offset += 1) {
      const node = docParagraphs[hunk.oldStart + offset]
      finalXml[hunk.oldStart + offset] = trackChanges && node ? markDeleted(node.xml) : null
      deleted += 1
    }

    const extraLines = newLines.slice(pairCount)
    if (extraLines.length > 0) {
      const anchor = pairCount > 0 ? hunk.oldStart + pairCount - 1 : hunk.oldStart - 1
      const template =
        (anchor >= 0 ? docParagraphs[anchor] : undefined) ??
        docParagraphs[hunk.oldStart] ??
        docParagraphs[docParagraphs.length - 1]
      if (!template) return { bytes: null, reason: 'layout-mismatch' }
      const insertedXml: string[] = []
      for (let offset = 0; offset < extraLines.length; offset += 1) {
        const item = nonEmptyItems[newStart + pairCount + offset]
        if (!item) return { bytes: null, reason: 'layout-mismatch' }
        const next = buildReplacement(template.xml, item)
        if (next === null) return { bytes: null, reason: 'layout-mismatch' }
        insertedXml.push(markInserted(next))
      }
      if (anchor >= 0) after[anchor]!.push(...insertedXml)
      else before.push(...insertedXml)
      inserted += insertedXml.length
    }
  }

  for (const [oldIndex, newIndex] of forcedPairs) {
    if (isDeletedIndex(diff, oldIndex)) continue
    const node = docParagraphs[oldIndex]
    const item = nonEmptyItems[newIndex]
    if (!node || !item) return { bytes: null, reason: 'layout-mismatch' }
    const next = buildReplacement(node.xml, item)
    if (next === null) return { bytes: null, reason: 'layout-mismatch' }
    finalXml[oldIndex] = next
    replaced += 1
  }

  // 未命中的段落原样保留(computeHunkDiff 保证 equal 行不被改写)。
  for (let index = 0; index < docParagraphs.length; index += 1) {
    if (finalXml[index] === null && !isDeletedIndex(diff, index)) {
      finalXml[index] = docParagraphs[index]!.xml
    }
    finalXml[index] ??= null
  }

  const segments: string[] = []
  let cursor = 0
  for (let index = 0; index < docParagraphs.length; index += 1) {
    const node = docParagraphs[index]!
    segments.push(xml.slice(cursor, node.start))
    if (index === 0 && before.length > 0) segments.push(before.join(''))
    const replacement = finalXml[index]
    if (replacement) segments.push(replacement)
    if (after[index]!.length > 0) segments.push(after[index]!.join(''))
    cursor = node.end
  }
  segments.push(xml.slice(cursor))

  try {
    zip.file('word/document.xml', segments.join(''))
    const bytes = await zip.generateAsync({ type: 'uint8array', compression: 'DEFLATE' })
    return {
      bytes,
      replacedParagraphs: replaced,
      insertedParagraphs: inserted,
      deletedParagraphs: deleted,
    }
  } catch {
    return { bytes: null, reason: 'zip-failed' }
  }
}

/**
 * 用修订后的行替换原段落。`originalText` 必须与 docx 正文提取结果一致
 * (即同一份文件、同一条提取链路),否则返回 `layout-mismatch`。
 */
export async function patchDocxParagraphTexts(
  data: Uint8Array,
  originalText: string,
  mergedText: string,
): Promise<DocxPatchResult> {
  return patchDocxParagraphItems(
    data,
    originalText,
    nonEmptyLines(mergedText).map((text) => ({ text })),
    (templateXml, item) => setParagraphText(templateXml, item.text),
  )
}

function applyDocxParagraphAlign(paragraphXml: string, align: DocxParagraphAlign | null): string {
  const openMatch = /^<w:p(?:\s+[^>]*)?>/.exec(paragraphXml)
  if (!openMatch) return paragraphXml
  const pPrMatch = /<w:pPr>([\s\S]*?)<\/w:pPr>/.exec(paragraphXml)
  const inner = removeWordTag(pPrMatch ? pPrMatch[1]! : '', 'jc')
  const jc =
    align === null || align === 'left'
      ? ''
      : `<w:jc w:val="${align === 'justify' ? 'both' : align}"/>`
  if (pPrMatch) return paragraphXml.replace(pPrMatch[0], `<w:pPr>${inner}${jc}</w:pPr>`)
  const selfClosed = /<w:pPr\s*\/>/.exec(paragraphXml)
  if (selfClosed) {
    if (!jc && inner.length === 0) return paragraphXml
    return paragraphXml.replace(selfClosed[0], `<w:pPr>${inner}${jc}</w:pPr>`)
  }
  if (!jc) return paragraphXml
  return `${openMatch[0]}<w:pPr>${jc}</w:pPr>${paragraphXml.slice(openMatch[0].length)}`
}

/**
 * 只改写指定正文段落的对齐方式（w:pPr/w:jc），不改动段落文字、字体与表格。
 * `paragraphIndex` 为文档非空段落的顺序号（含表格内段落，与 extractDocxEditorSeed().paragraphs 一致）。
 */
export async function patchDocxParagraphAlignments(
  data: Uint8Array,
  edits: readonly DocxParagraphAlignEdit[],
): Promise<DocxPatchResult> {
  const loaded = await loadDocumentXml(data)
  if ('reason' in loaded) return { bytes: null, reason: loaded.reason }
  const { zip, xml } = loaded
  const docParagraphs = parseParagraphs(xml).filter((node) => node.text.trim().length > 0)
  if (docParagraphs.length === 0) return { bytes: null, reason: 'empty-document' }
  const targets = new Map<number, DocxParagraphAlign | null>()
  for (const edit of edits) {
    if (
      !Number.isInteger(edit.paragraphIndex) ||
      edit.paragraphIndex < 0 ||
      edit.paragraphIndex >= docParagraphs.length
    ) {
      return { bytes: null, reason: 'layout-mismatch' }
    }
    targets.set(edit.paragraphIndex, edit.align)
  }
  if (targets.size === 0) return { bytes: data, changedParagraphs: 0 }
  const replacements = new Map<number, string>()
  for (const [index, align] of targets) {
    const node = docParagraphs[index]!
    const next = applyDocxParagraphAlign(node.xml, align)
    if (next !== node.xml) replacements.set(index, next)
  }
  if (replacements.size === 0) return { bytes: data, changedParagraphs: 0 }
  const segments: string[] = []
  let cursor = 0
  for (let index = 0; index < docParagraphs.length; index += 1) {
    const node = docParagraphs[index]!
    segments.push(xml.slice(cursor, node.start))
    segments.push(replacements.get(index) ?? node.xml)
    cursor = node.end
  }
  segments.push(xml.slice(cursor))
  try {
    zip.file('word/document.xml', segments.join(''))
    const bytes = await zip.generateAsync({ type: 'uint8array', compression: 'DEFLATE' })
    return { bytes, changedParagraphs: replacements.size }
  } catch {
    return { bytes: null, reason: 'zip-failed' }
  }
}

function runMarkEnabled(rPr: string, tag: string): boolean {
  const match = new RegExp(`<w:${tag}(?:\\s[^>]*)?(?:/>|>([\\s\\S]*?)</w:${tag}>)`).exec(rPr)
  if (!match) return false
  const val = /\bw:val="([^"]*)"/.exec(match[0])?.[1]
  return !(val === '0' || val === 'false' || val === 'none')
}

function paragraphMarksOf(paragraphXml: string): DocxParagraphMarks {
  const runs = [...paragraphXml.matchAll(/<w:r(?:\s+[^>]*)?>[\s\S]*?<\/w:r>/g)]
    .map((match) => match[0])
    .filter((run) => /<w:t\b/.test(run))
  if (runs.length === 0) return { bold: false, italic: false, underline: false }
  const all = (tag: string): boolean =>
    runs.every((run) => {
      const rPr = /<w:rPr>([\s\S]*?)<\/w:rPr>/.exec(run)?.[1] ?? ''
      return runMarkEnabled(rPr, tag)
    })
  return { bold: all('b'), italic: all('i'), underline: all('u') }
}

function paragraphTextStyleOf(paragraphXml: string): DocxParagraphTextStyle {
  const runs = [...paragraphXml.matchAll(/<w:r(?:\s+[^>]*)?>[\s\S]*?<\/w:r>/g)]
    .map((match) => match[0])
    .filter((run) => /<w:t\b/.test(run))
  const first = runs[0] ?? ''
  const rPr = /<w:rPr>([\s\S]*?)<\/w:rPr>/.exec(first)?.[1] ?? ''
  const szRaw = /<w:sz\b[^>]*w:val="([0-9.]+)"/.exec(rPr)?.[1]
  const fontSize = szRaw ? Number(szRaw) / 2 : undefined
  const colorRaw = /<w:color\b[^>]*w:val="([0-9A-Fa-f]{6})"/.exec(rPr)?.[1]
  const fontTag = /<w:rFonts\b[^>]*>/.exec(rPr)?.[0] ?? ''
  const fontRaw =
    /\bw:eastAsia="([^"]+)"/.exec(fontTag)?.[1] ?? /\bw:ascii="([^"]+)"/.exec(fontTag)?.[1]
  const fontFamily = fontRaw ? decodeHtmlEntities(fontRaw).trim() : undefined
  return {
    ...(fontSize && Number.isFinite(fontSize) ? { fontSize } : {}),
    ...(colorRaw ? { color: colorRaw.toUpperCase() } : {}),
    ...(fontFamily ? { fontFamily } : {}),
  }
}

function transformDocxParagraphRunRPr(
  paragraphXml: string,
  transform: (rPrInner: string) => string,
): string {
  return paragraphXml.replace(/<w:r(?:\s+[^>]*)?>[\s\S]*?<\/w:r>/g, (run) => {
    if (!/<w:t\b/.test(run)) return run
    const rPrMatch = /<w:rPr>([\s\S]*?)<\/w:rPr>/.exec(run)
    const selfClosed = !rPrMatch && /<w:rPr\s*\/>/.test(run)
    const base = rPrMatch ? rPrMatch[1]! : ''
    const nextInner = transform(base)
    if (rPrMatch) {
      const nextRPr = nextInner ? `<w:rPr>${nextInner}</w:rPr>` : ''
      return run.replace(rPrMatch[0], nextRPr)
    }
    if (selfClosed) {
      if (!nextInner) return run
      return run.replace(/<w:rPr\s*\/>/, `<w:rPr>${nextInner}</w:rPr>`)
    }
    if (!nextInner) return run
    const openMatch = /^<w:r(?:\s+[^>]*)?>/.exec(run)
    if (!openMatch) return run
    return `${openMatch[0]}<w:rPr>${nextInner}</w:rPr>${run.slice(openMatch[0].length)}`
  })
}

function applyDocxParagraphRunMark(
  paragraphXml: string,
  tag: string,
  enabled: boolean,
  extra = '',
): string {
  return transformDocxParagraphRunRPr(paragraphXml, (base) => applyMark(base, tag, enabled, extra))
}

/**
 * 改写指定正文段落的整段文字字号（w:sz / w:szCs，半磅）与颜色（w:color），
 * 只动段落内文字 run 的 rPr，不改文字、对齐、加粗/斜体/下划线与表格。
 */
export async function patchDocxParagraphTextStyles(
  data: Uint8Array,
  edits: readonly DocxParagraphTextStyleEdit[],
): Promise<DocxPatchResult> {
  const loaded = await loadDocumentXml(data)
  if ('reason' in loaded) return { bytes: null, reason: loaded.reason }
  const { zip, xml } = loaded
  const docParagraphs = parseParagraphs(xml).filter((node) => node.text.trim().length > 0)
  if (docParagraphs.length === 0) return { bytes: null, reason: 'empty-document' }
  const targets = new Map<
    number,
    { fontSize?: number | null; color?: string | null; fontFamily?: string | null }
  >()
  for (const edit of edits) {
    if (
      !Number.isInteger(edit.paragraphIndex) ||
      edit.paragraphIndex < 0 ||
      edit.paragraphIndex >= docParagraphs.length
    ) {
      return { bytes: null, reason: 'layout-mismatch' }
    }
    const merged: { fontSize?: number | null; color?: string | null; fontFamily?: string | null } =
      {
        ...(targets.get(edit.paragraphIndex) ?? {}),
      }
    if (edit.fontSize !== undefined) {
      if (edit.fontSize !== null) {
        if (!Number.isFinite(edit.fontSize) || edit.fontSize < 1 || edit.fontSize > 400) {
          return { bytes: null, reason: 'layout-mismatch' }
        }
        merged.fontSize = Math.round(edit.fontSize * 2) / 2
      } else {
        merged.fontSize = null
      }
    }
    if (edit.color !== undefined) {
      if (edit.color === null) {
        merged.color = null
      } else {
        const normalized = normalizeColor(edit.color)
        if (!normalized) return { bytes: null, reason: 'layout-mismatch' }
        merged.color = normalized
      }
    }
    if (edit.fontFamily !== undefined) {
      if (edit.fontFamily === null) {
        merged.fontFamily = null
      } else {
        const trimmed = edit.fontFamily.trim()
        if (!trimmed || trimmed.length > 64) {
          return { bytes: null, reason: 'layout-mismatch' }
        }
        merged.fontFamily = trimmed
      }
    }
    targets.set(edit.paragraphIndex, merged)
  }
  if (targets.size === 0) return { bytes: data, changedParagraphs: 0 }
  const replacements = new Map<number, string>()
  for (const [index, style] of targets) {
    const node = docParagraphs[index]!
    let next = node.xml
    if (style.fontSize !== undefined) {
      next = transformDocxParagraphRunRPr(next, (base) => {
        const cleaned = removeWordTag(removeWordTag(base, 'sz'), 'szCs')
        if (style.fontSize === null || style.fontSize === undefined) return cleaned
        const half = Math.round(style.fontSize * 2)
        return `${cleaned}<w:sz w:val="${half}"/><w:szCs w:val="${half}"/>`
      })
    }
    if (style.color !== undefined) {
      next = transformDocxParagraphRunRPr(next, (base) => {
        const cleaned = removeWordTag(base, 'color')
        if (!style.color) return cleaned
        return `${cleaned}<w:color w:val="${style.color}"/>`
      })
    }
    if (style.fontFamily !== undefined) {
      next = transformDocxParagraphRunRPr(next, (base) => {
        const cleaned = removeWordTag(base, 'rFonts')
        if (!style.fontFamily) return cleaned
        const escaped = escapeXmlAttr(style.fontFamily)
        return `${cleaned}<w:rFonts w:ascii="${escaped}" w:hAnsi="${escaped}" w:eastAsia="${escaped}" w:cs="${escaped}"/>`
      })
    }
    if (next !== node.xml) replacements.set(index, next)
  }
  if (replacements.size === 0) return { bytes: data, changedParagraphs: 0 }
  const segments: string[] = []
  let cursor = 0
  for (let index = 0; index < docParagraphs.length; index += 1) {
    const node = docParagraphs[index]!
    segments.push(xml.slice(cursor, node.start))
    segments.push(replacements.get(index) ?? node.xml)
    cursor = node.end
  }
  segments.push(xml.slice(cursor))
  try {
    zip.file('word/document.xml', segments.join(''))
    const bytes = await zip.generateAsync({ type: 'uint8array', compression: 'DEFLATE' })
    return { bytes, changedParagraphs: replacements.size }
  } catch {
    return { bytes: null, reason: 'zip-failed' }
  }
}

/**
 * 改写指定正文段落的整段文字格式（加粗 w:b / 斜体 w:i / 下划线 w:u），
 * 只动段落内文字 run 的 rPr，不改文字、对齐与表格。
 */
export async function patchDocxParagraphMarks(
  data: Uint8Array,
  edits: readonly DocxParagraphMarkEdit[],
): Promise<DocxPatchResult> {
  const loaded = await loadDocumentXml(data)
  if ('reason' in loaded) return { bytes: null, reason: loaded.reason }
  const { zip, xml } = loaded
  const docParagraphs = parseParagraphs(xml).filter((node) => node.text.trim().length > 0)
  if (docParagraphs.length === 0) return { bytes: null, reason: 'empty-document' }
  const targets = new Map<number, { bold?: boolean; italic?: boolean; underline?: boolean }>()
  for (const edit of edits) {
    if (
      !Number.isInteger(edit.paragraphIndex) ||
      edit.paragraphIndex < 0 ||
      edit.paragraphIndex >= docParagraphs.length
    ) {
      return { bytes: null, reason: 'layout-mismatch' }
    }
    const merged: { bold?: boolean; italic?: boolean; underline?: boolean } = {
      ...(targets.get(edit.paragraphIndex) ?? {}),
    }
    if (edit.bold !== undefined) merged.bold = edit.bold
    if (edit.italic !== undefined) merged.italic = edit.italic
    if (edit.underline !== undefined) merged.underline = edit.underline
    targets.set(edit.paragraphIndex, merged)
  }
  if (targets.size === 0) return { bytes: data, changedParagraphs: 0 }
  const replacements = new Map<number, string>()
  for (const [index, marks] of targets) {
    const node = docParagraphs[index]!
    let next = node.xml
    if (marks.bold !== undefined) next = applyDocxParagraphRunMark(next, 'b', marks.bold)
    if (marks.italic !== undefined) next = applyDocxParagraphRunMark(next, 'i', marks.italic)
    if (marks.underline !== undefined) {
      next = applyDocxParagraphRunMark(next, 'u', marks.underline, ' w:val="single"')
    }
    if (next !== node.xml) replacements.set(index, next)
  }
  if (replacements.size === 0) return { bytes: data, changedParagraphs: 0 }
  const segments: string[] = []
  let cursor = 0
  for (let index = 0; index < docParagraphs.length; index += 1) {
    const node = docParagraphs[index]!
    segments.push(xml.slice(cursor, node.start))
    segments.push(replacements.get(index) ?? node.xml)
    cursor = node.end
  }
  segments.push(xml.slice(cursor))
  try {
    zip.file('word/document.xml', segments.join(''))
    const bytes = await zip.generateAsync({ type: 'uint8array', compression: 'DEFLATE' })
    return { bytes, changedParagraphs: replacements.size }
  } catch {
    return { bytes: null, reason: 'zip-failed' }
  }
}

/** 文档编辑器里的一段内联文字；marks 与 Tiptap 工具栏的基础格式对齐。 */
export interface DocxEditorRun {
  readonly text: string
  readonly bold?: boolean
  readonly italic?: boolean
  readonly underline?: boolean
  readonly strike?: boolean
  readonly superscript?: boolean
  readonly subscript?: boolean
  /** 字号（磅）。 */
  readonly fontSize?: number
  /** 字体名称（如 宋体 / 微软雅黑 / Arial）。 */
  readonly fontFamily?: string
  /** 文字颜色，大写六位十六进制（不带 #）。 */
  readonly color?: string
  /** 背景高亮，大写六位十六进制（不带 #）。 */
  readonly highlight?: string
  /** 外部超链接地址；仅接受 http/https/mailto/tel。 */
  readonly hyperlink?: string
}

/** 文档编辑器里的一段块级正文。 */
export interface DocxEditorParagraph extends ParagraphBuilderItem {
  readonly runs: readonly DocxEditorRun[]
  readonly heading?: 1 | 2 | 3
  readonly align?: 'left' | 'center' | 'right' | 'justify'
  readonly list?: 'bullet' | 'ordered'
  readonly ordinal?: number
  /** 列表层级（0 为顶层，依次递增）。 */
  readonly listLevel?: number
  readonly quote?: boolean
  /** 行距倍数（1 / 1.15 / 1.5 / 2 ...）。 */
  readonly lineHeight?: number
  /** 段前间距（磅）。 */
  readonly spaceBefore?: number
  /** 段后间距（磅）。 */
  readonly spaceAfter?: number
  /** 首行缩进（字符数）。 */
  readonly firstLineIndent?: number
  /** 段落前是否插入分页符（段前分页）。 */
  readonly pageBreakBefore?: boolean
}

/** 把 CSS 颜色（#rgb / #rrggbb / rgb() / rgba()）规整成大写六位十六进制。 */
export function normalizeColor(raw: string | null | undefined): string | undefined {
  const value = (raw ?? '').trim()
  if (!value || value === 'transparent') return undefined
  const hex = /^#?([0-9a-f]{6})$/i.exec(value)
  if (hex) return hex[1]!.toUpperCase()
  const short = /^#?([0-9a-f]{3})$/i.exec(value)
  if (short) {
    const [r, g, b] = short[1]!.split('')
    return `${r}${r}${g}${g}${b}${b}`.toUpperCase()
  }
  const rgb =
    /^rgba?\(\s*([0-9.]+)\s*,\s*([0-9.]+)\s*,\s*([0-9.]+)(?:\s*,\s*([0-9.]+))?\s*\)$/i.exec(value)
  if (!rgb) return undefined
  if (rgb[4] !== undefined && Number(rgb[4]) === 0) return undefined
  const channel = (part: string): string =>
    Math.max(0, Math.min(255, Math.round(Number(part))))
      .toString(16)
      .padStart(2, '0')
  return `${channel(rgb[1]!)}${channel(rgb[2]!)}${channel(rgb[3]!)}`.toUpperCase()
}

/** 规整外部超链接并拒绝脚本等危险协议；返回空表示不写入超链接。 */
export function normalizeDocxHyperlink(raw: string | null | undefined): string | undefined {
  const value = (raw ?? '').trim()
  if (!value) return undefined
  if (/^(https?:\/\/|mailto:|tel:)/i.test(value)) return value
  if (/^www\./i.test(value)) return `https://${value}`
  return undefined
}

/** 从 CSS font-family 列表取首个可用字体名（去引号；纯通用族返回空）。 */
function firstFontFamily(raw: string | null | undefined): string | undefined {
  const first = (raw ?? '').split(',')[0]?.replace(/['"]/g, '').trim()
  if (!first) return undefined
  const generic = new Set([
    'serif',
    'sans-serif',
    'monospace',
    'cursive',
    'fantasy',
    'system-ui',
    'inherit',
    'initial',
  ])
  return generic.has(first.toLowerCase()) ? undefined : first
}

/** CSS 字号 → 磅（px 按 96dpi 折算；保留半磅精度）。 */
export function parseFontSizePt(raw: string | null | undefined): number | undefined {
  const match = /^([0-9.]+)\s*(pt|px)?$/i.exec((raw ?? '').trim())
  if (!match) return undefined
  const value = Number(match[1])
  if (!Number.isFinite(value) || value <= 0) return undefined
  const pt = match[2]?.toLowerCase() === 'px' ? value * 0.75 : value
  const rounded = Math.round(pt * 2) / 2
  return rounded >= 6 && rounded <= 96 ? rounded : undefined
}

function tagPresent(xml: string, name: string): boolean {
  return new RegExp(`<w:${name}(?:\\s[^>]*)?/?>`, 'i').test(xml)
}

function headingLevelOf(pPr: string): 1 | 2 | 3 | undefined {
  const style = /<w:pStyle[^>]*w:val="([^"]*)"/.exec(pPr)?.[1] ?? ''
  const match = /(?:heading|标题)\s*([1-6])/i.exec(style)
  if (!match) return undefined
  return Math.min(3, Math.max(1, Number(match[1]))) as 1 | 2 | 3
}

function alignmentOf(pPr: string): DocxEditorParagraph['align'] {
  const jc = /<w:jc[^>]*w:val="([^"]*)"/.exec(pPr)?.[1] ?? ''
  if (jc === 'center') return 'center'
  if (jc === 'right' || jc === 'end') return 'right'
  if (jc === 'both' || jc === 'distribute') return 'justify'
  return undefined
}

function parseLengthPt(raw: string | null | undefined): number | undefined {
  const match = /^([0-9.]+)\s*(pt|px)?$/i.exec((raw ?? '').trim())
  if (!match) return undefined
  const value = Number(match[1])
  if (!Number.isFinite(value) || value < 0) return undefined
  const pt = match[2]?.toLowerCase() === 'px' ? value * 0.75 : value
  return Math.round(pt * 10) / 10
}

function parseLineHeight(raw: string | null | undefined): number | undefined {
  const value = (raw ?? '').trim()
  if (!value || value === 'normal') return undefined
  const numeric = Number(value)
  if (Number.isFinite(numeric) && numeric > 0) return Math.round(numeric * 100) / 100
  const percent = /^([0-9.]+)%$/.exec(value)
  if (percent) {
    const ratio = Number(percent[1]) / 100
    return ratio > 0 ? Math.round(ratio * 100) / 100 : undefined
  }
  return undefined
}

function parseIndentChars(raw: string | null | undefined): number | undefined {
  const match = /^([0-9.]+)\s*em$/i.exec((raw ?? '').trim())
  if (!match) return undefined
  const value = Number(match[1])
  return Number.isFinite(value) && value >= 0 ? value : undefined
}

const DOCX_RUN_RE = /<w:r(?:\s+[^>]*)?>[\s\S]*?<\/w:r>/g

function runText(runXml: string): string {
  const parts: string[] = []
  TEXT_TOKEN_RE.lastIndex = 0
  let match: RegExpExecArray | null
  while ((match = TEXT_TOKEN_RE.exec(runXml)) !== null) {
    if (match[1] !== undefined) parts.push(decodeHtmlEntities(match[1]))
    else if (match[0].startsWith('<w:tab')) parts.push('\t')
    else parts.push('\n')
  }
  return parts.join('')
}

/** 把单个 `<w:r>` 转成带格式的 HTML，保留字号/字体/颜色/高亮与加粗等行内样式。 */
function runHtml(runXml: string): string {
  const text = runText(runXml)
  if (!text) return ''
  const rPr = /<w:rPr>([\s\S]*?)<\/w:rPr>/.exec(runXml)?.[1] ?? ''
  let inner = escapeHtml(text).replace(/\n/g, '<br>')
  if (tagPresent(rPr, 'strike')) inner = `<s>${inner}</s>`
  if (tagPresent(rPr, 'u')) inner = `<u>${inner}</u>`
  if (tagPresent(rPr, 'i')) inner = `<em>${inner}</em>`
  if (tagPresent(rPr, 'b')) inner = `<strong>${inner}</strong>`

  const styles: string[] = []
  const rFonts = /<w:rFonts\b([^>]*)\/>/.exec(rPr)?.[1] ?? ''
  const font =
    /w:eastAsia="([^"]*)"/.exec(rFonts)?.[1] ?? /w:ascii="([^"]*)"/.exec(rFonts)?.[1] ?? ''
  const cleanFont = font.replace(/["';<>]/g, '').trim()
  if (cleanFont) {
    styles.push(`font-family:${cleanFont.includes(' ') ? `'${cleanFont}'` : cleanFont}`)
  }
  const size = /<w:sz\b[^>]*w:val="([0-9.]+)"/.exec(rPr)?.[1]
  if (size) {
    const pt = Number(size) / 2
    if (Number.isFinite(pt) && pt > 0) styles.push(`font-size:${pt}pt`)
  }
  const color = normalizeColor(/<w:color\b[^>]*w:val="([^"]*)"/.exec(rPr)?.[1])
  if (color) styles.push(`color:#${color}`)
  const fill = /<w:shd\b[^>]*w:fill="([^"]*)"/.exec(rPr)?.[1]
  const highlight = normalizeColor(fill)
  if (highlight) styles.push(`background-color:#${highlight}`)
  if (styles.length > 0) inner = `<span style="${styles.join(';')}">${inner}</span>`
  const vertAlign = /<w:vertAlign\b[^>]*w:val="([^"]*)"/.exec(rPr)?.[1]
  if (vertAlign === 'superscript') inner = `<sup>${inner}</sup>`
  else if (vertAlign === 'subscript') inner = `<sub>${inner}</sub>`
  return inner
}

async function readDocxHyperlinkRelationships(zip: JSZip): Promise<Map<string, string>> {
  const links = new Map<string, string>()
  const rels = (await zip.file('word/_rels/document.xml.rels')?.async('string')) ?? ''
  for (const match of rels.matchAll(/<Relationship\b[^>]*\/>/g)) {
    const tag = match[0]
    if (!tag.includes('/hyperlink') || !/TargetMode="External"/i.test(tag)) continue
    const id = xmlAttr(tag, 'Id')
    const target = normalizeDocxHyperlink(xmlAttr(tag, 'Target'))
    if (id && target) links.set(id, target)
  }
  return links
}

function paragraphInnerHtml(xml: string, links: ReadonlyMap<string, string>): string {
  const content = maskDocxTextboxes(xml)
  if (!content.includes('<w:hyperlink')) {
    let plain = ''
    DOCX_RUN_RE.lastIndex = 0
    let match: RegExpExecArray | null
    while ((match = DOCX_RUN_RE.exec(content)) !== null) plain += runHtml(match[0])
    return plain
  }
  let html = ''
  const tokenRe =
    /<w:hyperlink\b([^>]*)>([\s\S]*?)<\/w:hyperlink>|<w:r(?:\s+[^>]*)?>[\s\S]*?<\/w:r>/g
  let match: RegExpExecArray | null
  while ((match = tokenRe.exec(content)) !== null) {
    if (match[2] === undefined) {
      html += runHtml(match[0])
      continue
    }
    const rid = xmlAttr(match[1] ?? '', 'r:id')
    const url = rid ? links.get(rid) : undefined
    let runs = ''
    const runRe = /<w:r(?:\s+[^>]*)?>[\s\S]*?<\/w:r>/g
    let runMatch: RegExpExecArray | null
    while ((runMatch = runRe.exec(match[2])) !== null) runs += runHtml(runMatch[0])
    if (!runs) continue
    html += url
      ? `<a href="${escapeXmlAttr(url)}" target="_blank" rel="noopener noreferrer">${runs}</a>`
      : runs
  }
  return html
}
/** 读出 docx 段落正文，生成可直接喂给现有富文本编辑器的初始 HTML。 */
const DOCX_HEADER_REL_TYPE =
  'http://schemas.openxmlformats.org/officeDocument/2006/relationships/header'
const DOCX_FOOTER_REL_TYPE =
  'http://schemas.openxmlformats.org/officeDocument/2006/relationships/footer'
const DOCX_HYPERLINK_REL_TYPE =
  'http://schemas.openxmlformats.org/officeDocument/2006/relationships/hyperlink'
const DOCX_HEADER_CONTENT_TYPE =
  'application/vnd.openxmlformats-officedocument.wordprocessingml.header+xml'
const DOCX_FOOTER_CONTENT_TYPE =
  'application/vnd.openxmlformats-officedocument.wordprocessingml.footer+xml'
const DOCX_SETTINGS_REL_TYPE =
  'http://schemas.openxmlformats.org/officeDocument/2006/relationships/settings'
const DOCX_SETTINGS_CONTENT_TYPE =
  'application/vnd.openxmlformats-officedocument.wordprocessingml.settings+xml'

const DOCX_PAPER_TWIPS: Readonly<Record<DocxPaperSize, readonly [number, number]>> = {
  A4: [11906, 16838],
  A3: [16838, 23811],
  Letter: [12240, 15840],
}

const DOCX_MARGIN_TWIPS: Readonly<
  Record<DocxPageMargin, Readonly<Record<'top' | 'right' | 'bottom' | 'left', number>>>
> = {
  narrow: { top: 720, right: 720, bottom: 720, left: 720 },
  normal: { top: 1440, right: 1800, bottom: 1440, left: 1800 },
  wide: { top: 1800, right: 2880, bottom: 1800, left: 2880 },
}

const EMPTY_DOCX_PAGE_LAYOUT: DocxPageLayout = {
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

interface DocxSectPrNode {
  readonly index: number
  readonly xml: string
}

function docxSectPrNodes(xml: string): DocxSectPrNode[] {
  const nodes: DocxSectPrNode[] = []
  const pattern = /<w:sectPr\b[^>]*>[\s\S]*?<\/w:sectPr>/g
  let match: RegExpExecArray | null
  while ((match = pattern.exec(xml)) !== null) {
    nodes.push({ index: match.index, xml: match[0] })
  }
  return nodes
}

function docxReferenceTag(xml: string, kind: 'header' | 'footer', type = 'default'): string | null {
  const pattern = new RegExp(`<w:${kind}Reference\\b[^>]*>`, 'g')
  for (const match of xml.matchAll(pattern)) {
    if ((xmlAttr(match[0], 'w:type') ?? 'default') === type) return match[0]
  }
  return null
}

/**
 * 解析页眉页脚部件 XML 为「段落 + 富格式片段」模型。
 * 自动页码域（w:fldSimple）由 pageNumber 单独表达，不进入文本片段。
 */
function docxHeaderFooterParagraphsFromXml(xml: string): DocxHeaderFooterParagraph[] {
  if (!xml) return []
  const withoutFields = xml.replace(/<w:fldSimple\b[^>]*>[\s\S]*?<\/w:fldSimple>/g, '')
  const paragraphsXml = withoutFields.match(/<w:p\b[^>]*>[\s\S]*?<\/w:p>/g) ?? []
  const parsed: DocxHeaderFooterParagraph[] = []
  for (const paragraphXml of paragraphsXml) {
    const pPr = /<w:pPr\b[^>]*>[\s\S]*?<\/w:pPr>/.exec(paragraphXml)?.[0] ?? ''
    const jcVal = /<w:jc\b[^>]*w:val="([^"]+)"/.exec(pPr)?.[1]?.toLowerCase() ?? ''
    const alignment: DocxHeaderFooterAlignment | undefined =
      jcVal === 'center'
        ? 'center'
        : jcVal === 'right' || jcVal === 'end'
          ? 'right'
          : jcVal === 'left' || jcVal === 'start'
            ? 'left'
            : undefined
    const body = pPr ? paragraphXml.replace(pPr, '') : paragraphXml
    const runs: DocxHeaderFooterRun[] = []
    const runRe = /<w:r\b[^>]*>[\s\S]*?<\/w:r>/g
    let runMatch: RegExpExecArray | null
    while ((runMatch = runRe.exec(body)) !== null) {
      const runXml = runMatch[0]
      const rPr = /<w:rPr\b[^>]*>[\s\S]*?<\/w:rPr>/.exec(runXml)?.[0] ?? ''
      const flagOn = (name: string): boolean => {
        const tag = new RegExp(`<w:${name}\\b[^>]*/?>`).exec(rPr)?.[0]
        if (!tag) return false
        const val = xmlAttr(tag, 'w:val')?.toLowerCase()
        return val !== '0' && val !== 'false' && val !== 'off' && val !== 'none'
      }
      const bold = flagOn('b')
      const italic = flagOn('i')
      const underline = flagOn('u')
      const szTag = /<w:sz\b[^>]*\/?>/.exec(rPr)?.[0]
      const szHalf = szTag ? Number(xmlAttr(szTag, 'w:val') ?? '') : Number.NaN
      const fontSize =
        Number.isFinite(szHalf) && szHalf >= 1 && szHalf <= 144 ? szHalf / 2 : undefined
      const colorTag = /<w:color\b[^>]*\/?>/.exec(rPr)?.[0]
      const colorRaw = (colorTag ? xmlAttr(colorTag, 'w:val') ?? '' : '').toUpperCase()
      const color = /^[0-9A-F]{6}$/.test(colorRaw) ? colorRaw : undefined
      let text = ''
      const tokenRe = /<w:t\b[^>]*>([\s\S]*?)<\/w:t>|<w:br\b[^>]*\/?>|<w:tab\b[^>]*\/?>/g
      let tokenMatch: RegExpExecArray | null
      while ((tokenMatch = tokenRe.exec(runXml)) !== null) {
        if (tokenMatch[1] !== undefined) text += decodeHtmlEntities(tokenMatch[1])
        else if (tokenMatch[0].startsWith('<w:br')) text += '\n'
        else text += '\t'
      }
      if (!text) continue
      const previous = runs[runs.length - 1]
      if (
        previous &&
        previous.bold === bold &&
        previous.italic === italic &&
        previous.underline === underline &&
        previous.fontSize === fontSize &&
        previous.color === color
      ) {
        runs[runs.length - 1] = { ...previous, text: previous.text + text }
        continue
      }
      runs.push({
        text,
        ...(bold ? { bold: true } : {}),
        ...(italic ? { italic: true } : {}),
        ...(underline ? { underline: true } : {}),
        ...(fontSize !== undefined ? { fontSize } : {}),
        ...(color ? { color } : {}),
      })
    }
    while (runs.length > 0 && runs[runs.length - 1]!.text.trim() === '') runs.pop()
    parsed.push({ runs, ...(alignment ? { alignment } : {}) })
  }
  const isBlank = (paragraph: DocxHeaderFooterParagraph): boolean =>
    paragraph.runs.every((run) => run.text.trim().length === 0)
  while (parsed.length > 1 && isBlank(parsed[parsed.length - 1]!)) parsed.pop()
  while (parsed.length > 1 && isBlank(parsed[0]!)) parsed.shift()
  if (parsed.length === 1 && parsed[0]!.runs.length === 0) return []
  return parsed
}

/** 富格式段落降为纯文本：段落换行拼接并去掉首尾空白。 */
function docxHeaderFooterPlainText(paragraphs: readonly DocxHeaderFooterParagraph[]): string {
  return paragraphs
    .map((paragraph) => paragraph.runs.map((run) => run.text).join(''))
    .join('\n')
    .trim()
}

function docxHeaderFooterText(xml: string): string {
  return docxHeaderFooterPlainText(docxHeaderFooterParagraphsFromXml(xml))
}

function docxHeaderFooterHasPageNumber(xml: string | undefined): boolean {
  if (!xml) return false
  return (
    /<w:fldSimple\b[^>]*w:instr="[^"]*(?:^|\s)PAGE(?:\s|\\|")/i.test(xml) ||
    /<w:instrText\b[^>]*>\s*PAGE(?:\s|\\|$)/i.test(xml)
  )
}

function docxHeaderFooterWatermark(xml: string | undefined): string {
  if (!xml) return ''
  const match = /<v:textpath\b[^>]*\bstring="([^"]*)"/i.exec(xml)
  return match?.[1] ? decodeHtmlEntities(match[1]).trim() : ''
}

function docxPaperOf(
  w: number,
  h: number,
): {
  readonly paper: DocxPaperSize | 'custom'
  readonly orientation: DocxPageOrientation
} {
  const landscape = w > h
  const short = landscape ? h : w
  const long = landscape ? w : h
  for (const paper of Object.keys(DOCX_PAPER_TWIPS) as DocxPaperSize[]) {
    const [pw, ph] = DOCX_PAPER_TWIPS[paper]
    if (Math.abs(short - pw) <= 30 && Math.abs(long - ph) <= 30) {
      return { paper, orientation: landscape ? 'landscape' : 'portrait' }
    }
  }
  return { paper: 'custom', orientation: landscape ? 'landscape' : 'portrait' }
}

function docxMarginOf(attrs: {
  readonly top: number
  readonly right: number
  readonly bottom: number
  readonly left: number
}): DocxPageMargin | 'custom' {
  for (const margin of Object.keys(DOCX_MARGIN_TWIPS) as DocxPageMargin[]) {
    const expected = DOCX_MARGIN_TWIPS[margin]
    if (
      Math.abs(attrs.top - expected.top) <= 30 &&
      Math.abs(attrs.right - expected.right) <= 30 &&
      Math.abs(attrs.bottom - expected.bottom) <= 30 &&
      Math.abs(attrs.left - expected.left) <= 30
    ) {
      return margin
    }
  }
  return 'custom'
}

function parseDocxMarginAttrs(tag: string | undefined): {
  readonly top: number
  readonly right: number
  readonly bottom: number
  readonly left: number
} {
  return {
    top: Number(xmlAttr(tag ?? '', 'w:top') ?? 1440),
    right: Number(xmlAttr(tag ?? '', 'w:right') ?? 1800),
    bottom: Number(xmlAttr(tag ?? '', 'w:bottom') ?? 1440),
    left: Number(xmlAttr(tag ?? '', 'w:left') ?? 1800),
  }
}

interface DocxHeaderFooterPartInfo {
  readonly text: string
  readonly xml: string
  readonly pageNumber: boolean
  readonly watermark: string
}

async function readDocxHeaderFooterPart(
  zip: JSZip,
  rid: string | undefined,
  rels: ReadonlyMap<string, { readonly type: string; readonly target: string }>,
  kind: 'header' | 'footer',
): Promise<DocxHeaderFooterPartInfo> {
  const empty: DocxHeaderFooterPartInfo = { text: '', xml: '', pageNumber: false, watermark: '' }
  if (!rid) return empty
  const relation = rels.get(rid)
  if (!relation || !relation.type.endsWith(`/${kind}`)) return empty
  const entry = zip.file(normalizeDocxMediaTarget(relation.target))
  if (!entry) return empty
  try {
    const xml = await entry.async('string')
    return {
      text: docxHeaderFooterText(xml),
      xml,
      pageNumber: kind === 'footer' && docxHeaderFooterHasPageNumber(xml),
      watermark: kind === 'header' ? docxHeaderFooterWatermark(xml) : '',
    }
  } catch {
    return empty
  }
}

function docxSettingFlagEnabled(settingsXml: string, tagName: string): boolean {
  const tag = new RegExp(`<w:${tagName}\\b[^>]*\\/?>`).exec(settingsXml)?.[0]
  if (!tag) return false
  const value = (xmlAttr(tag, 'w:val') ?? '').toLowerCase()
  return value !== '0' && value !== 'false' && value !== 'off'
}

function docxUpdateSettingFlag(settingsXml: string, tagName: string, enabled: boolean): string {
  const pattern = new RegExp(
    `<w:${tagName}\\b[^>]*\\/>|<w:${tagName}\\b[^>]*>[\\s\\S]*?<\\/w:${tagName}>`,
    'g',
  )
  const tagXml = `<w:${tagName}/>`
  if (!enabled) return settingsXml.replace(pattern, '')
  if (!settingsXml) {
    return (
      '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<w:settings xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">' +
      `${tagXml}</w:settings>`
    )
  }
  if (new RegExp(`<w:${tagName}\\b`).test(settingsXml)) {
    return settingsXml.replace(pattern, tagXml)
  }
  const closing = settingsXml.indexOf('</w:settings>')
  if (closing >= 0) {
    return settingsXml.slice(0, closing) + tagXml + settingsXml.slice(closing)
  }
  if (/<w:settings\b[^>]*\/>/.test(settingsXml)) {
    return settingsXml.replace(/<w:settings\b([^>]*)\/>/, `<w:settings$1>${tagXml}</w:settings>`)
  }
  return settingsXml
}

function docxColumnsOf(sectXml: string): DocxPageColumns {
  const tag = /<w:cols\b[^>]*>/.exec(sectXml)?.[0]
  const num = Number(xmlAttr(tag ?? '', 'w:num') ?? '1')
  return num === 2 ? 2 : num === 3 ? 3 : 1
}

async function readDocxPageLayout(zip: JSZip, xml: string): Promise<DocxPageLayout> {
  const sect = docxSectPrNodes(xml).at(-1)?.xml ?? ''
  const pgSzTag = /<w:pgSz\b[^>]*>/.exec(sect)?.[0]
  const width = Number(xmlAttr(pgSzTag ?? '', 'w:w') ?? DOCX_PAPER_TWIPS.A4[0])
  const height = Number(xmlAttr(pgSzTag ?? '', 'w:h') ?? DOCX_PAPER_TWIPS.A4[1])
  const paperInfo = docxPaperOf(width, height)
  const marTag = /<w:pgMar\b[^>]*>/.exec(sect)?.[0] ?? ''
  const margins = parseDocxMarginAttrs(marTag)
  const readMarginMetric = (name: string, fallback: number): number => {
    const value = Number(xmlAttr(marTag, `w:${name}`) ?? '')
    return Number.isFinite(value) && value >= 0 ? value : fallback
  }
  const gutter = readMarginMetric('gutter', 0)
  const headerDistance = readMarginMetric('header', 851)
  const footerDistance = readMarginMetric('footer', 992)
  const lnTag = /<w:lnNumType\b[^>]*\/?>/.exec(sect)?.[0] ?? ''
  const lnRestartRaw = xmlAttr(lnTag, 'w:restart') ?? ''
  const lnCountByRaw = Number(xmlAttr(lnTag, 'w:countBy') ?? '1')
  const lnStartRaw = Number(xmlAttr(lnTag, 'w:start') ?? '1')
  const lineNumbering: DocxLineNumbering | null = lnTag
    ? {
        restart: DOCX_LINE_NUMBER_RESTARTS.includes(lnRestartRaw as DocxLineNumberRestart)
          ? (lnRestartRaw as DocxLineNumberRestart)
          : 'newPage',
        countBy:
          Number.isInteger(lnCountByRaw) && lnCountByRaw >= 1 && lnCountByRaw <= 9999
            ? lnCountByRaw
            : 1,
        start:
          Number.isInteger(lnStartRaw) && lnStartRaw >= 1 && lnStartRaw <= 9999 ? lnStartRaw : 1,
      }
    : null
  const margin = docxMarginOf(margins)
  const backgroundColor =
    /<w:background\b[^>]*w:color="([0-9A-Fa-f]{6})"/.exec(xml)?.[1]?.toUpperCase() ?? null
  const bordersTag =
    /<w:pgBorders\b[^>]*\/>|<w:pgBorders\b[^>]*>[\s\S]*?<\/w:pgBorders>/.exec(sect)?.[0] ?? ''
  const borderSide = (
    name: string,
  ): { enabled: boolean; style: string; size: number; color: string } => {
    const tag = new RegExp(`<w:${name}\\b[^>]*/>`).exec(bordersTag)?.[0] ?? ''
    const val = xmlAttr(tag, 'w:val')?.toLowerCase() ?? ''
    const size = Number(xmlAttr(tag, 'w:sz') ?? '4')
    const color = (xmlAttr(tag, 'w:color') ?? '000000').toUpperCase()
    return {
      enabled: !!tag && val !== 'nil' && val !== 'none' && val !== '',
      style: val,
      size: Number.isFinite(size) ? size : 4,
      color: /^[0-9A-F]{6}$/.test(color) ? color : '000000',
    }
  }
  const borderSides = ['top', 'right', 'bottom', 'left'].map((side) => borderSide(side))
  const hasAnyPageBorder = borderSides.some((side) => side.enabled)
  const firstBorder = borderSides.find((side) => side.enabled)
  const styleValue = firstBorder?.style ?? ''
  const pageBorders: DocxPageBorders | null = hasAnyPageBorder
    ? {
        top: borderSides[0]!.enabled,
        right: borderSides[1]!.enabled,
        bottom: borderSides[2]!.enabled,
        left: borderSides[3]!.enabled,
        style:
          styleValue === 'double' || styleValue === 'dashed' || styleValue === 'dotted'
            ? styleValue
            : 'single',
        size: firstBorder?.size ?? 4,
        color: firstBorder?.color ?? '000000',
      }
    : null

  const rels = new Map<string, { readonly type: string; readonly target: string }>()
  const relsEntry = zip.file('word/_rels/document.xml.rels')
  if (relsEntry) {
    try {
      const relsXml = await relsEntry.async('string')
      for (const match of relsXml.matchAll(/<Relationship\b[^>]*>/g)) {
        const id = xmlAttr(match[0], 'Id')
        const type = xmlAttr(match[0], 'Type')
        const target = xmlAttr(match[0], 'Target')
        if (id && type && target) rels.set(id, { type, target })
      }
    } catch {
      // 关系文件损坏时仍展示页面设置，页眉页脚为空。
    }
  }
  const pgNumTypeTag = /<w:pgNumType\b[^>]*\/?>/.exec(sect)?.[0] ?? ''
  const rawPageNumberFormat = xmlAttr(pgNumTypeTag, 'w:fmt') ?? ''
  const pageNumberFormat: DocxPageNumberFormat = DOCX_PAGE_NUMBER_FORMATS.includes(
    rawPageNumberFormat as DocxPageNumberFormat,
  )
    ? (rawPageNumberFormat as DocxPageNumberFormat)
    : 'decimal'
  const rawPageNumberStart = Number(xmlAttr(pgNumTypeTag, 'w:start') ?? '')
  const pageNumberStart =
    Number.isInteger(rawPageNumberStart) && rawPageNumberStart >= 1 && rawPageNumberStart <= 9999
      ? rawPageNumberStart
      : null
  const partCache = new Map<string, Promise<DocxHeaderFooterPartInfo>>()
  const readPartByRid = (
    rid: string | undefined,
    kind: 'header' | 'footer',
  ): Promise<DocxHeaderFooterPartInfo> => {
    const key = `${kind}:${rid ?? ''}`
    let pending = partCache.get(key)
    if (!pending) {
      pending = readDocxHeaderFooterPart(zip, rid, rels, kind)
      partCache.set(key, pending)
    }
    return pending
  }
  const slotDefs: readonly {
    readonly key: 'header' | 'footer' | 'firstHeader' | 'firstFooter' | 'evenHeader' | 'evenFooter'
    readonly kind: 'header' | 'footer'
    readonly type: 'default' | 'first' | 'even'
  }[] = [
    { key: 'header', kind: 'header', type: 'default' },
    { key: 'footer', kind: 'footer', type: 'default' },
    { key: 'firstHeader', kind: 'header', type: 'first' },
    { key: 'firstFooter', kind: 'footer', type: 'first' },
    { key: 'evenHeader', kind: 'header', type: 'even' },
    { key: 'evenFooter', kind: 'footer', type: 'even' },
  ]
  const allSects = docxSectPrNodes(xml)
  const sections: DocxSectionHeaderFooter[] = []
  for (let index = 0; index < allSects.length; index += 1) {
    const sectXml = allSects[index]!.xml
    const prev = sections[index - 1]
    const paragraphsBySlot: Record<
      'header' | 'footer' | 'firstHeader' | 'firstFooter' | 'evenHeader' | 'evenFooter',
      readonly DocxHeaderFooterParagraph[]
    > = {
      header: [],
      footer: [],
      firstHeader: [],
      firstFooter: [],
      evenHeader: [],
      evenFooter: [],
    }
    const linked: Record<
      'header' | 'footer' | 'firstHeader' | 'firstFooter' | 'evenHeader' | 'evenFooter',
      boolean
    > = {
      header: false,
      footer: false,
      firstHeader: false,
      firstFooter: false,
      evenHeader: false,
      evenFooter: false,
    }
    let pageNumber = false
    let watermark = ''
    for (const def of slotDefs) {
      const ref = docxReferenceTag(sectXml, def.kind, def.type)
      const rid = ref ? xmlAttr(ref, 'r:id') : undefined
      if (!rid && prev) {
        linked[def.key] = true
        paragraphsBySlot[def.key] = prev[def.key]
        if (def.key === 'footer') pageNumber = prev.pageNumber
        if (def.key === 'header') watermark = prev.watermark
        continue
      }
      if (!rid) continue
      const part = await readPartByRid(rid, def.kind)
      paragraphsBySlot[def.key] = docxHeaderFooterParagraphsFromXml(part.xml)
      if (def.key === 'footer') pageNumber = part.pageNumber
      if (def.key === 'header') watermark = part.watermark
    }
    sections.push({
      index,
      linkedToPrevious: linked,
      header: paragraphsBySlot.header,
      footer: paragraphsBySlot.footer,
      firstHeader: paragraphsBySlot.firstHeader,
      firstFooter: paragraphsBySlot.firstFooter,
      evenHeader: paragraphsBySlot.evenHeader,
      evenFooter: paragraphsBySlot.evenFooter,
      pageNumber,
      watermark,
    })
  }
  const lastSection = sections.at(-1)
  let settingsXml = ''
  try {
    settingsXml = (await zip.file('word/settings.xml')?.async('string')) ?? ''
  } catch {
    settingsXml = ''
  }
  const vAlignTag = /<w:vAlign\b[^>]*\/?>/.exec(sect)?.[0] ?? ''
  const rawVerticalAlignment = (xmlAttr(vAlignTag, 'w:val') ?? '').toLowerCase()
  const verticalAlignment: DocxVerticalAlignment = DOCX_VERTICAL_ALIGNMENTS.includes(
    rawVerticalAlignment as DocxVerticalAlignment,
  )
    ? (rawVerticalAlignment as DocxVerticalAlignment)
    : 'top'
  return {
    paper: paperInfo.paper,
    orientation: paperInfo.orientation,
    margin,
    margins,
    backgroundColor,
    pageBorders,
    header: lastSection ? docxHeaderFooterPlainText(lastSection.header) : '',
    footer: lastSection ? docxHeaderFooterPlainText(lastSection.footer) : '',
    pageNumber: lastSection?.pageNumber ?? false,
    pageNumberFormat,
    pageNumberStart,
    differentFirstPage: /<w:titlePg\b/.test(sect),
    firstHeader: lastSection ? docxHeaderFooterPlainText(lastSection.firstHeader) : '',
    firstFooter: lastSection ? docxHeaderFooterPlainText(lastSection.firstFooter) : '',
    differentOddEvenPages: docxSettingFlagEnabled(settingsXml, 'evenAndOddHeaders'),
    evenHeader: lastSection ? docxHeaderFooterPlainText(lastSection.evenHeader) : '',
    evenFooter: lastSection ? docxHeaderFooterPlainText(lastSection.evenFooter) : '',
    verticalAlignment,
    mirrorMargins: docxSettingFlagEnabled(settingsXml, 'mirrorMargins'),
    gutter,
    headerDistance,
    footerDistance,
    lineNumbering,
    watermark: lastSection?.watermark ?? '',
    columns: docxColumnsOf(sect),
    sections,
  }
}

interface DocxHeaderFooterOptions {
  readonly pageNumber?: boolean
  readonly watermark?: string
  /** 富格式段落；传入时优先于纯文本 text 构建正文。 */
  readonly paragraphs?: readonly DocxHeaderFooterParagraph[]
}

const DOCX_HEADER_FOOTER_DEFAULT_PPR = '<w:pPr><w:jc w:val="center"/></w:pPr>'
const DOCX_HEADER_FOOTER_DEFAULT_RPR =
  '<w:rPr><w:sz w:val="18"/><w:szCs w:val="18"/><w:color w:val="666666"/></w:rPr>'

function docxHeaderFooterRunXml(run: DocxHeaderFooterRun, baseRPr: string): string {
  const baseSizeTag = /<w:sz\b[^>]*\/?>/.exec(baseRPr)?.[0]
  const baseSize = baseSizeTag ? Number(xmlAttr(baseSizeTag, 'w:val') ?? '') : Number.NaN
  const sizeHalf =
    run.fontSize !== undefined
      ? Math.round(run.fontSize * 2)
      : Number.isFinite(baseSize) && baseSize > 0
        ? baseSize
        : 18
  const baseColorTag = /<w:color\b[^>]*\/?>/.exec(baseRPr)?.[0]
  const baseColorRaw = baseColorTag ? (xmlAttr(baseColorTag, 'w:val') ?? '').toUpperCase() : ''
  const color = run.color
    ? run.color.toUpperCase()
    : /^[0-9A-F]{6}$/.test(baseColorRaw)
      ? baseColorRaw
      : '666666'
  let rPr = '<w:rPr>'
  if (run.bold) rPr += '<w:b/><w:bCs/>'
  if (run.italic) rPr += '<w:i/><w:iCs/>'
  if (run.underline) rPr += '<w:u w:val="single"/>'
  rPr += `<w:sz w:val="${sizeHalf}"/><w:szCs w:val="${sizeHalf}"/><w:color w:val="${color}"/></w:rPr>`
  const content = run.text
    .split('\n')
    .map(
      (line, index) =>
        `${index > 0 ? '<w:br/>' : ''}<w:t xml:space="preserve">${escapeHtml(line)}</w:t>`,
    )
    .join('')
  return `<w:r>${rPr}${content}</w:r>`
}

function buildHeaderFooterRichBody(
  kind: 'header' | 'footer',
  paragraphs: readonly DocxHeaderFooterParagraph[],
  options: DocxHeaderFooterOptions | undefined,
  rPr: string,
): { readonly pPr: string; readonly body: string } {
  const withPageNumber = kind === 'footer' && options?.pageNumber === true
  const watermark =
    kind === 'header' && options?.watermark ? docxWatermarkParagraphXml(options.watermark) : ''
  const list: readonly DocxHeaderFooterParagraph[] =
    paragraphs.length > 0 ? paragraphs : [{ runs: [] }]
  let body = ''
  list.forEach((paragraph, index) => {
    const alignment = paragraph.alignment ?? 'center'
    const paragraphPPr = `<w:pPr><w:jc w:val="${alignment}"/></w:pPr>`
    let runsXml = paragraph.runs.map((run) => docxHeaderFooterRunXml(run, rPr)).join('')
    if (index === list.length - 1 && withPageNumber) {
      if (runsXml) runsXml += '<w:r><w:t xml:space="preserve"> </w:t></w:r>'
      runsXml += `<w:fldSimple w:instr=" PAGE "><w:r>${rPr}<w:t>1</w:t></w:r></w:fldSimple>`
    }
    body += `<w:p>${paragraphPPr}${runsXml}</w:p>`
  })
  const firstAlignment = list[0]?.alignment ?? 'center'
  return { pPr: `<w:pPr><w:jc w:val="${firstAlignment}"/></w:pPr>`, body: `${body}${watermark}` }
}

function docxWatermarkParagraphXml(text: string): string {
  if (!text.trim()) return ''
  const value = escapeXmlAttr(text.trim())
  return (
    '<w:p><w:pPr><w:jc w:val="center"/></w:pPr><w:r><w:pict>' +
    '<v:shapetype id="_x0000_t136" coordsize="21600,21600" o:spt="136" adj="10800" path="m@7,l@8,m@5,21600l@6,21600e">' +
    '<v:formulas><v:f eqn="sum #0 0 10800"/><v:f eqn="prod #0 2 1"/><v:f eqn="sum 21600 0 @1"/><v:f eqn="sum 0 0 @2"/>' +
    '<v:f eqn="sum 21600 0 @3"/><v:f eqn="if @0 @3 0"/><v:f eqn="if @0 21600 @1"/><v:f eqn="if @0 0 @2"/>' +
    '<v:f eqn="if @0 @4 21600"/><v:f eqn="mid @5 @6"/><v:f eqn="mid @8 @5"/><v:f eqn="mid @7 @8"/>' +
    '<v:f eqn="mid @6 @7"/><v:f eqn="sum @6 0 @5"/></v:formulas>' +
    '<v:path textpathok="t" o:connecttype="custom" o:connectlocs="@9,0;@10,10800;@11,21600;@12,10800" o:connectangles="270,180,90,0"/>' +
    '<v:textpath on="t" fitshape="t"/></v:shapetype>' +
    '<v:shape id="IhuiTextWatermark" o:spid="_x0000_s2049" type="#_x0000_t136" ' +
    'style="position:absolute;margin-left:0;margin-top:0;width:468pt;height:117pt;rotation:315;z-index:-251658752;mso-position-horizontal:center;mso-position-horizontal-relative:margin;mso-position-vertical:center;mso-position-vertical-relative:margin" ' +
    `o:allowincell="f" fillcolor="silver" stroked="f"><v:fill opacity=".5"/>` +
    `<v:textpath style="font-family:&quot;HarmonyOS Sans SC&quot;;font-size:1pt" string="${value}"/></v:shape>` +
    '</w:pict></w:r></w:p>'
  )
}

function buildHeaderFooterParagraphBody(
  kind: 'header' | 'footer',
  text: string,
  options?: DocxHeaderFooterOptions,
  pPr = DOCX_HEADER_FOOTER_DEFAULT_PPR,
  rPr = DOCX_HEADER_FOOTER_DEFAULT_RPR,
): { readonly pPr: string; readonly body: string } {
  if (options?.paragraphs !== undefined) {
    return buildHeaderFooterRichBody(kind, options.paragraphs, options, rPr)
  }
  const pieces = text.split('\n').map((line) => escapeHtml(line))
  const runContent = pieces
    .map((piece, index) => `${index > 0 ? '<w:br/>' : ''}<w:t xml:space="preserve">${piece}</w:t>`)
    .join('')
  const textRun = text.length > 0 ? `<w:r>${rPr}${runContent}</w:r>` : ''
  const withPageNumber = kind === 'footer' && options?.pageNumber === true
  const spacer = textRun && withPageNumber ? '<w:r><w:t xml:space="preserve"> </w:t></w:r>' : ''
  const pageField = withPageNumber
    ? `<w:fldSimple w:instr=" PAGE "><w:r>${rPr}<w:t>1</w:t></w:r></w:fldSimple>`
    : ''
  const watermark =
    kind === 'header' && options?.watermark ? docxWatermarkParagraphXml(options.watermark) : ''
  return {
    pPr,
    body: `<w:p>${pPr}${textRun}${spacer}${pageField}</w:p>${watermark}`,
  }
}

function buildHeaderFooterPartXml(
  kind: 'header' | 'footer',
  text: string,
  options?: DocxHeaderFooterOptions,
): string {
  const root = kind === 'header' ? 'w:hdr' : 'w:ftr'
  const { body } = buildHeaderFooterParagraphBody(kind, text, options)
  return (
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    `<${root} xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:v="urn:schemas-microsoft-com:vml" xmlns:o="urn:schemas-microsoft-com:office:office">` +
    `${body}</${root}>`
  )
}

function rewriteHeaderFooterPartXml(
  existingXml: string | undefined,
  kind: 'header' | 'footer',
  text: string,
  options?: DocxHeaderFooterOptions,
): string {
  if (!existingXml) return buildHeaderFooterPartXml(kind, text, options)
  const root = kind === 'header' ? 'w:hdr' : 'w:ftr'
  const open = new RegExp(`<${root}\\b[^>]*>`).exec(existingXml)?.[0]
  if (!open) return buildHeaderFooterPartXml(kind, text, options)
  const firstParagraph = /<w:p\b[^>]*>[\s\S]*?<\/w:p>/.exec(existingXml)?.[0]
  const pPr = firstParagraph
    ? (/<w:pPr\b[^>]*>[\s\S]*?<\/w:pPr>/.exec(firstParagraph)?.[0] ??
      DOCX_HEADER_FOOTER_DEFAULT_PPR)
    : DOCX_HEADER_FOOTER_DEFAULT_PPR
  const rPr = firstParagraph
    ? (/<w:rPr\b[^>]*>[\s\S]*?<\/w:rPr>/.exec(firstParagraph)?.[0] ??
      DOCX_HEADER_FOOTER_DEFAULT_RPR)
    : DOCX_HEADER_FOOTER_DEFAULT_RPR
  const { body } = buildHeaderFooterParagraphBody(kind, text, options, pPr, rPr)
  let nextOpen = open
  if (!nextOpen.includes('xmlns:v=')) {
    nextOpen = nextOpen.replace(/^<w:hdr\b/, '<w:hdr xmlns:v="urn:schemas-microsoft-com:vml"')
  }
  if (!nextOpen.includes('xmlns:o=')) {
    nextOpen = nextOpen.replace(
      /^<w:hdr\b/,
      '<w:hdr xmlns:o="urn:schemas-microsoft-com:office:office"',
    )
  }
  return `${nextOpen}${body}</${root}>`
}

function nextRelationshipId(relsXml: string): string {
  let max = 0
  for (const match of relsXml.matchAll(/<Relationship\b[^>]*>/g)) {
    const id = xmlAttr(match[0], 'Id') ?? ''
    const numeric = /^rId(\d+)$/.exec(id)
    if (numeric) max = Math.max(max, Number(numeric[1]))
  }
  return `rId${max + 1}`
}

function nextHeaderFooterPartPath(zip: JSZip, kind: 'header' | 'footer'): string {
  const prefix = kind === 'header' ? 'headerIhui' : 'footerIhui'
  for (let index = 1; index < 1000; index += 1) {
    const candidate = `word/${prefix}${index}.xml`
    if (!zip.file(candidate)) return candidate
  }
  return `word/${prefix}${Date.now()}.xml`
}

function ensureContentTypeOverride(
  typesXml: string,
  partPath: string,
  contentType: string,
): string {
  const partName = `/${partPath}`
  const escapedPartName = escapeXmlAttr(partName)
  if (typesXml.includes(`PartName="${partName}"`)) return typesXml
  const override = `<Override PartName="${escapedPartName}" ContentType="${contentType}"/>`
  if (typesXml.includes('</Types>')) return typesXml.replace('</Types>', `${override}</Types>`)
  return typesXml
}

function insertSectPrElement(
  inner: string,
  tag: string,
  elementXml: string,
  afterOrder: readonly string[],
): string {
  const existing = new RegExp(`<w:${tag}\\b[^>]*/>|<w:${tag}\\b[^>]*>[\\s\\S]*?<\\/w:${tag}>`).exec(
    inner,
  )
  if (existing) {
    return inner.replace(existing[0], elementXml)
  }
  let insertAt = inner.length
  for (const after of afterOrder) {
    const match = new RegExp(`<w:${after}\\b`).exec(inner)
    if (match && match.index < insertAt) insertAt = match.index
  }
  return `${inner.slice(0, insertAt)}${elementXml}${inner.slice(insertAt)}`
}

function insertSectPrReference(inner: string, kind: 'header' | 'footer', refXml: string): string {
  if (kind === 'header') {
    const firstFooter = inner.search(/<w:footerReference\b/)
    if (firstFooter >= 0)
      return `${inner.slice(0, firstFooter)}${refXml}${inner.slice(firstFooter)}`
    return `${refXml}${inner}`
  }
  const refs = [...inner.matchAll(/<w:(?:header|footer)Reference\b[^>]*\/>/g)]
  const last = refs.at(-1)
  if (!last || last.index === undefined) return `${refXml}${inner}`
  const insertAt = last.index + last[0].length
  return `${inner.slice(0, insertAt)}${refXml}${inner.slice(insertAt)}`
}

async function loadDocumentRelationships(zip: JSZip): Promise<string> {
  const relsEntry = zip.file('word/_rels/document.xml.rels')
  if (!relsEntry) return ''
  try {
    return await relsEntry.async('string')
  } catch {
    return ''
  }
}

function isValidDocxHeaderFooterParagraphs(
  value: unknown,
): value is readonly DocxHeaderFooterParagraph[] {
  if (!Array.isArray(value) || value.length > 64) return false
  let total = 0
  return value.every((paragraph) => {
    if (!paragraph || typeof paragraph !== 'object') return false
    const candidate = paragraph as { runs?: unknown; alignment?: unknown }
    if (
      candidate.alignment !== undefined &&
      candidate.alignment !== 'left' &&
      candidate.alignment !== 'center' &&
      candidate.alignment !== 'right'
    ) {
      return false
    }
    if (!Array.isArray(candidate.runs) || candidate.runs.length > 256) return false
    return candidate.runs.every((run) => {
      if (!run || typeof run !== 'object') return false
      const item = run as Record<string, unknown>
      if (typeof item.text !== 'string' || item.text.length > 4000) return false
      total += item.text.length
      if (total > 60000) return false
      for (const flag of ['bold', 'italic', 'underline']) {
        if (item[flag] !== undefined && typeof item[flag] !== 'boolean') return false
      }
      if (
        item.fontSize !== undefined &&
        (typeof item.fontSize !== 'number' ||
          !Number.isFinite(item.fontSize) ||
          item.fontSize < 0.5 ||
          item.fontSize > 72)
      ) {
        return false
      }
      if (
        item.color !== undefined &&
        (typeof item.color !== 'string' || !/^[0-9A-Fa-f]{6}$/.test(item.color))
      ) {
        return false
      }
      return true
    })
  })
}

async function patchDocxPageLayout(
  data: Uint8Array,
  patch: DocxPageLayoutPatch,
): Promise<DocxPatchResult> {
  const loaded = await loadDocumentXml(data)
  if ('reason' in loaded) return { bytes: null, reason: loaded.reason }
  const { zip, xml } = loaded
  let workingXml = xml
  if (patch.sectionBreakAfterParagraph !== undefined) {
    const paragraphNumber = patch.sectionBreakAfterParagraph
    if (!Number.isInteger(paragraphNumber) || paragraphNumber < 1) {
      return { bytes: null, reason: 'xml-failed' }
    }
    const paragraphNodes = parseParagraphs(workingXml).filter((node) => node.text.trim().length > 0)
    const target = paragraphNodes[paragraphNumber - 1]
    if (!target) return { bytes: null, reason: 'xml-failed' }
    if (
      documentTableRegions(workingXml).some((r) => target.start >= r.start && target.end <= r.end)
    ) {
      return { bytes: null, reason: 'xml-failed' }
    }
    const sectionSects = docxSectPrNodes(workingXml)
    if (sectionSects.length === 0) return { bytes: null, reason: 'xml-failed' }
    const containingSect =
      sectionSects.find((sect) => sect.index >= target.end) ??
      sectionSects[sectionSects.length - 1]!
    const breakParagraph = `<w:p><w:pPr>${containingSect.xml}</w:pPr></w:p>`
    workingXml = workingXml.slice(0, target.end) + breakParagraph + workingXml.slice(target.end)
  }
  const sects = docxSectPrNodes(workingXml)
  if (sects.length === 0) return { bytes: null, reason: 'xml-failed' }
  const settingsPath = 'word/settings.xml'
  const settingsEntry = zip.file(settingsPath)
  const originalSettingsXml = settingsEntry ? await settingsEntry.async('string') : ''
  const originalDifferentOddEvenPages = docxSettingFlagEnabled(
    originalSettingsXml,
    'evenAndOddHeaders',
  )
  const nextDifferentOddEvenPages = patch.differentOddEvenPages ?? originalDifferentOddEvenPages

  const hasHeaderChange = patch.header !== undefined || patch.watermark !== undefined
  const hasFooterChange = patch.footer !== undefined || patch.pageNumber !== undefined
  const hasPaperChange = patch.paper !== undefined
  const hasOrientationChange = patch.orientation !== undefined
  const hasMarginChange = patch.margin !== undefined || patch.margins !== undefined
  const hasMarginMetricsChange =
    patch.gutter !== undefined ||
    patch.headerDistance !== undefined ||
    patch.footerDistance !== undefined
  const hasLineNumberingChange = patch.lineNumbering !== undefined
  const hasSectionBreakInsert = patch.sectionBreakAfterParagraph !== undefined
  const hasSectionHeadersFootersChange =
    patch.sectionHeadersFooters !== undefined && patch.sectionHeadersFooters.length > 0
  const hasColumnsChange = patch.columns !== undefined
  const hasBackgroundChange = patch.backgroundColor !== undefined
  const hasPageBordersChange = patch.pageBorders !== undefined
  const hasPageNumberStyleChange =
    patch.pageNumberFormat !== undefined || patch.pageNumberStart !== undefined
  const hasTitlePageChange = patch.differentFirstPage !== undefined
  const hasFirstHeaderChange = patch.firstHeader !== undefined || hasTitlePageChange
  const hasFirstFooterChange = patch.firstFooter !== undefined || hasTitlePageChange
  const hasVerticalAlignChange = patch.verticalAlignment !== undefined
  const hasMirrorMarginsChange = patch.mirrorMargins !== undefined
  const hasOddEvenChange = patch.differentOddEvenPages !== undefined
  const hasEvenHeaderChange = patch.evenHeader !== undefined || hasOddEvenChange
  const hasEvenFooterChange =
    patch.evenFooter !== undefined ||
    hasOddEvenChange ||
    (patch.pageNumber !== undefined && nextDifferentOddEvenPages)
  const hasLayoutChange =
    hasPaperChange ||
    hasOrientationChange ||
    hasMarginChange ||
    hasMarginMetricsChange ||
    hasLineNumberingChange ||
    hasColumnsChange ||
    hasBackgroundChange ||
    hasPageBordersChange ||
    hasPageNumberStyleChange ||
    hasTitlePageChange ||
    hasVerticalAlignChange
  if (
    !hasHeaderChange &&
    !hasFooterChange &&
    !hasLayoutChange &&
    !hasFirstHeaderChange &&
    !hasFirstFooterChange &&
    !hasOddEvenChange &&
    !hasEvenHeaderChange &&
    !hasEvenFooterChange &&
    !hasMirrorMarginsChange &&
    !hasSectionBreakInsert &&
    !hasSectionHeadersFootersChange
  ) {
    return { bytes: null }
  }
  if (
    patch.sectionIndex !== undefined &&
    (!Number.isInteger(patch.sectionIndex) || patch.sectionIndex < 0)
  ) {
    return { bytes: null, reason: 'xml-failed' }
  }
  if (patch.margins !== undefined) {
    const margins = patch.margins
    if (
      !margins ||
      typeof margins !== 'object' ||
      typeof margins.top !== 'number' ||
      typeof margins.right !== 'number' ||
      typeof margins.bottom !== 'number' ||
      typeof margins.left !== 'number' ||
      [margins.top, margins.right, margins.bottom, margins.left].some(
        (value) => !Number.isInteger(value) || value < 0 || value > 100000,
      )
    ) {
      return { bytes: null, reason: 'xml-failed' }
    }
  }
  if (patch.lineNumbering !== undefined && patch.lineNumbering !== null) {
    const ln = patch.lineNumbering
    if (
      typeof ln !== 'object' ||
      !DOCX_LINE_NUMBER_RESTARTS.includes(ln.restart) ||
      !Number.isInteger(ln.countBy) ||
      ln.countBy < 1 ||
      ln.countBy > 9999 ||
      !Number.isInteger(ln.start) ||
      ln.start < 1 ||
      ln.start > 9999
    ) {
      return { bytes: null, reason: 'xml-failed' }
    }
  }
  for (const metric of [patch.gutter, patch.headerDistance, patch.footerDistance]) {
    if (
      metric !== undefined &&
      (typeof metric !== 'number' || !Number.isInteger(metric) || metric < 0 || metric > 100000)
    ) {
      return { bytes: null, reason: 'xml-failed' }
    }
  }
  if (
    patch.backgroundColor !== undefined &&
    patch.backgroundColor !== null &&
    (typeof patch.backgroundColor !== 'string' || !/^[0-9A-Fa-f]{6}$/.test(patch.backgroundColor))
  ) {
    return { bytes: null, reason: 'xml-failed' }
  }
  if (patch.pageBorders !== undefined && patch.pageBorders !== null) {
    const borders = patch.pageBorders
    if (typeof borders !== 'object' || Array.isArray(borders)) {
      return { bytes: null, reason: 'xml-failed' }
    }
    if (
      typeof borders.top !== 'boolean' ||
      typeof borders.right !== 'boolean' ||
      typeof borders.bottom !== 'boolean' ||
      typeof borders.left !== 'boolean' ||
      (borders.style !== 'single' &&
        borders.style !== 'double' &&
        borders.style !== 'dashed' &&
        borders.style !== 'dotted') ||
      !Number.isInteger(borders.size) ||
      borders.size < 2 ||
      borders.size > 96 ||
      typeof borders.color !== 'string' ||
      !/^[0-9A-Fa-f]{6}$/.test(borders.color)
    ) {
      return { bytes: null, reason: 'xml-failed' }
    }
  }

  if (
    patch.pageNumberFormat !== undefined &&
    !DOCX_PAGE_NUMBER_FORMATS.includes(patch.pageNumberFormat)
  ) {
    return { bytes: null, reason: 'xml-failed' }
  }
  if (
    patch.pageNumberStart !== undefined &&
    patch.pageNumberStart !== null &&
    (!Number.isInteger(patch.pageNumberStart) ||
      patch.pageNumberStart < 1 ||
      patch.pageNumberStart > 9999)
  ) {
    return { bytes: null, reason: 'xml-failed' }
  }

  if (
    patch.verticalAlignment !== undefined &&
    !DOCX_VERTICAL_ALIGNMENTS.includes(patch.verticalAlignment)
  ) {
    return { bytes: null, reason: 'xml-failed' }
  }
  if (patch.sectionHeadersFooters !== undefined) {
    if (!Array.isArray(patch.sectionHeadersFooters) || patch.sectionHeadersFooters.length > 64) {
      return { bytes: null, reason: 'xml-failed' }
    }
    for (const entry of patch.sectionHeadersFooters) {
      if (
        !entry ||
        typeof entry !== 'object' ||
        !Number.isInteger(entry.sectionIndex) ||
        entry.sectionIndex < 0
      ) {
        return { bytes: null, reason: 'xml-failed' }
      }
      for (const key of [
        'header',
        'footer',
        'firstHeader',
        'firstFooter',
        'evenHeader',
        'evenFooter',
      ] as const) {
        const value = entry[key]
        if (value === undefined || value === null) continue
        if (!isValidDocxHeaderFooterParagraphs(value)) {
          return { bytes: null, reason: 'xml-failed' }
        }
      }
    }
  }

  const originalRelsXml = await loadDocumentRelationships(zip)
  let relsXml = originalRelsXml
  const typesEntry = zip.file('[Content_Types].xml')
  let typesXml = typesEntry ? await typesEntry.async('string') : ''

  const headerDefaultRef = docxReferenceTag(sects.at(-1)?.xml ?? '', 'header')
  const footerDefaultRef = docxReferenceTag(sects.at(-1)?.xml ?? '', 'footer')
  let headerRid = headerDefaultRef ? xmlAttr(headerDefaultRef, 'r:id') : undefined
  let footerRid = footerDefaultRef ? xmlAttr(footerDefaultRef, 'r:id') : undefined

  const existingPartXml = async (
    rid: string | undefined,
    kind: 'header' | 'footer',
  ): Promise<string | undefined> => {
    if (!rid) return undefined
    const relation = new RegExp(`<Relationship\\b[^>]*Id="${rid}"[^>]*>`).exec(relsXml)
    const target = relation ? xmlAttr(relation[0], 'Target') : undefined
    if (!target) return undefined
    const type = relation ? xmlAttr(relation[0], 'Type') : undefined
    if (type && !type.endsWith(`/${kind}`)) return undefined
    const entry = zip.file(normalizeDocxMediaTarget(target))
    return entry ? entry.async('string') : undefined
  }
  const originalSectXml = sects.at(-1)?.xml ?? ''
  const originalDifferentFirstPage = /<w:titlePg\b/.test(originalSectXml)
  const nextDifferentFirstPage = patch.differentFirstPage ?? originalDifferentFirstPage
  const firstHeaderDefaultRef = docxReferenceTag(originalSectXml, 'header', 'first')
  const firstFooterDefaultRef = docxReferenceTag(originalSectXml, 'footer', 'first')
  let firstHeaderRid = firstHeaderDefaultRef ? xmlAttr(firstHeaderDefaultRef, 'r:id') : undefined
  let firstFooterRid = firstFooterDefaultRef ? xmlAttr(firstFooterDefaultRef, 'r:id') : undefined
  const existingHeaderXml = hasHeaderChange ? await existingPartXml(headerRid, 'header') : undefined
  const existingFooterXml = hasFooterChange ? await existingPartXml(footerRid, 'footer') : undefined
  const anyFirstPageChange = hasFirstHeaderChange || hasFirstFooterChange
  const existingFirstHeaderXml =
    anyFirstPageChange && nextDifferentFirstPage
      ? await existingPartXml(firstHeaderRid, 'header')
      : undefined
  const existingFirstFooterXml =
    anyFirstPageChange && nextDifferentFirstPage
      ? await existingPartXml(firstFooterRid, 'footer')
      : undefined
  const evenHeaderDefaultRef = docxReferenceTag(originalSectXml, 'header', 'even')
  const evenFooterDefaultRef = docxReferenceTag(originalSectXml, 'footer', 'even')
  let evenHeaderRid = evenHeaderDefaultRef ? xmlAttr(evenHeaderDefaultRef, 'r:id') : undefined
  let evenFooterRid = evenFooterDefaultRef ? xmlAttr(evenFooterDefaultRef, 'r:id') : undefined
  const anyEvenChange = hasEvenHeaderChange || hasEvenFooterChange
  const existingEvenHeaderXml =
    anyEvenChange && nextDifferentOddEvenPages
      ? await existingPartXml(evenHeaderRid, 'header')
      : undefined
  const existingEvenFooterXml =
    anyEvenChange && nextDifferentOddEvenPages
      ? await existingPartXml(evenFooterRid, 'footer')
      : undefined
  const defaultFooterForEvenXml =
    hasEvenFooterChange && nextDifferentOddEvenPages && patch.pageNumber === undefined
      ? (existingFooterXml ?? (await existingPartXml(footerRid, 'footer')))
      : undefined

  const ensureRelationship = (
    kind: 'header' | 'footer',
    existingRid: string | undefined,
  ): { readonly rid: string; readonly path: string; readonly created: boolean } => {
    const type = kind === 'header' ? DOCX_HEADER_REL_TYPE : DOCX_FOOTER_REL_TYPE
    const contentType = kind === 'header' ? DOCX_HEADER_CONTENT_TYPE : DOCX_FOOTER_CONTENT_TYPE
    const matchExisting = existingRid
      ? new RegExp(`<Relationship\\b[^>]*Id="${existingRid}"[^>]*>`).exec(relsXml)
      : null
    const target = matchExisting ? xmlAttr(matchExisting[0], 'Target') : undefined
    if (existingRid && target) {
      return { rid: existingRid, path: normalizeDocxMediaTarget(target), created: false }
    }
    const rid = nextRelationshipId(relsXml)
    const partPath = nextHeaderFooterPartPath(zip, kind)
    const relativeTarget = partPath.replace(/^word\//, '')
    const relationship = `<Relationship Id="${rid}" Type="${type}" Target="${escapeXmlAttr(relativeTarget)}"/>`
    if (!relsXml) {
      relsXml =
        '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
        '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
        `${relationship}</Relationships>`
    } else if (relsXml.includes('</Relationships>')) {
      relsXml = relsXml.replace('</Relationships>', `${relationship}</Relationships>`)
    }
    typesXml = ensureContentTypeOverride(typesXml, partPath, contentType)
    return { rid, path: partPath, created: true }
  }

  if (hasHeaderChange) {
    const headerText =
      patch.header !== undefined
        ? patch.header.trim()
        : docxHeaderFooterText(existingHeaderXml ?? '')
    const watermark =
      patch.watermark !== undefined
        ? patch.watermark.trim()
        : docxHeaderFooterWatermark(existingHeaderXml)
    if (headerText.length > 0 || watermark.length > 0) {
      const ensured = ensureRelationship('header', headerRid)
      headerRid = ensured.rid
      const existingXml = ensured.created ? undefined : existingHeaderXml
      zip.file(
        ensured.path,
        rewriteHeaderFooterPartXml(existingXml, 'header', headerText, { watermark }),
      )
    } else if (headerRid) {
      const relation = new RegExp(`<Relationship\\b[^>]*Id="${headerRid}"[^>]*>`).exec(relsXml)
      const target = relation ? xmlAttr(relation[0], 'Target') : undefined
      if (target) zip.remove(normalizeDocxMediaTarget(target))
      relsXml = relsXml.replace(new RegExp(`<Relationship\\b[^>]*Id="${headerRid}"[^>]*/>`, ''), '')
      headerRid = undefined
    }
  }

  if (hasFooterChange) {
    const footerText =
      patch.footer !== undefined
        ? patch.footer.trim()
        : docxHeaderFooterText(existingFooterXml ?? '')
    const pageNumber =
      patch.pageNumber !== undefined
        ? patch.pageNumber
        : docxHeaderFooterHasPageNumber(existingFooterXml)
    if (footerText.length > 0 || pageNumber) {
      const ensured = ensureRelationship('footer', footerRid)
      footerRid = ensured.rid
      const existingXml = ensured.created ? undefined : existingFooterXml
      zip.file(
        ensured.path,
        rewriteHeaderFooterPartXml(existingXml, 'footer', footerText, { pageNumber }),
      )
    } else if (footerRid) {
      const relation = new RegExp(`<Relationship\\b[^>]*Id="${footerRid}"[^>]*>`).exec(relsXml)
      const target = relation ? xmlAttr(relation[0], 'Target') : undefined
      if (target) zip.remove(normalizeDocxMediaTarget(target))
      relsXml = relsXml.replace(new RegExp(`<Relationship\\b[^>]*Id="${footerRid}"[^>]*/>`, ''), '')
      footerRid = undefined
    }
  }

  const removePartRelationship = (rid: string | undefined, keepRid: string | undefined): void => {
    if (!rid || rid === keepRid) return
    const relation = new RegExp(`<Relationship\\b[^>]*Id="${rid}"[^>]*>`).exec(relsXml)
    const target = relation ? xmlAttr(relation[0], 'Target') : undefined
    if (target) zip.remove(normalizeDocxMediaTarget(target))
    relsXml = relsXml.replace(new RegExp(`<Relationship\\b[^>]*Id="${rid}"[^>]*/>`, ''), '')
  }

  if (hasFirstHeaderChange || hasFirstFooterChange) {
    if (nextDifferentFirstPage) {
      const firstHeaderText =
        patch.firstHeader !== undefined
          ? patch.firstHeader.trim()
          : docxHeaderFooterText(existingFirstHeaderXml ?? '')
      const ensuredHeader = ensureRelationship('header', firstHeaderRid)
      firstHeaderRid = ensuredHeader.rid
      zip.file(
        ensuredHeader.path,
        rewriteHeaderFooterPartXml(
          ensuredHeader.created ? undefined : existingFirstHeaderXml,
          'header',
          firstHeaderText,
          {},
        ),
      )
      const firstFooterText =
        patch.firstFooter !== undefined
          ? patch.firstFooter.trim()
          : docxHeaderFooterText(existingFirstFooterXml ?? '')
      const ensuredFooter = ensureRelationship('footer', firstFooterRid)
      firstFooterRid = ensuredFooter.rid
      zip.file(
        ensuredFooter.path,
        rewriteHeaderFooterPartXml(
          ensuredFooter.created ? undefined : existingFirstFooterXml,
          'footer',
          firstFooterText,
          {},
        ),
      )
    } else {
      removePartRelationship(firstHeaderRid, headerRid)
      removePartRelationship(firstFooterRid, footerRid)
      firstHeaderRid = undefined
      firstFooterRid = undefined
    }
  }

  if (anyEvenChange) {
    if (nextDifferentOddEvenPages) {
      const evenHeaderText =
        patch.evenHeader !== undefined
          ? patch.evenHeader.trim()
          : docxHeaderFooterText(existingEvenHeaderXml ?? '')
      const ensuredHeader = ensureRelationship('header', evenHeaderRid)
      evenHeaderRid = ensuredHeader.rid
      zip.file(
        ensuredHeader.path,
        rewriteHeaderFooterPartXml(
          ensuredHeader.created ? undefined : existingEvenHeaderXml,
          'header',
          evenHeaderText,
          {},
        ),
      )
      const evenFooterText =
        patch.evenFooter !== undefined
          ? patch.evenFooter.trim()
          : docxHeaderFooterText(existingEvenFooterXml ?? '')
      const evenPageNumber =
        patch.pageNumber !== undefined
          ? patch.pageNumber
          : existingEvenFooterXml
            ? docxHeaderFooterHasPageNumber(existingEvenFooterXml)
            : docxHeaderFooterHasPageNumber(defaultFooterForEvenXml)
      const ensuredFooter = ensureRelationship('footer', evenFooterRid)
      evenFooterRid = ensuredFooter.rid
      zip.file(
        ensuredFooter.path,
        rewriteHeaderFooterPartXml(
          ensuredFooter.created ? undefined : existingEvenFooterXml,
          'footer',
          evenFooterText,
          { pageNumber: evenPageNumber },
        ),
      )
    } else {
      removePartRelationship(evenHeaderRid, headerRid)
      removePartRelationship(evenFooterRid, footerRid)
      evenHeaderRid = undefined
      evenFooterRid = undefined
    }
  }

  let updatedXml = workingXml
  const sectNodes = docxSectPrNodes(updatedXml)
  const targetSectionIndex = patch.sectionIndex ?? sectNodes.length - 1
  if (!sectNodes[targetSectionIndex]) return { bytes: null, reason: 'xml-failed' }
  if (hasLayoutChange) {
    for (let index = sectNodes.length - 1; index >= 0; index -= 1) {
      if (index !== targetSectionIndex) continue
      const node = sectNodes[index]
      if (!node) continue
      const openMatch = /^<w:sectPr\b[^>]*>/.exec(node.xml)
      if (!openMatch) continue
      const open = openMatch[0]
      let inner = node.xml.slice(open.length, -'</w:sectPr>'.length)
      const pgSzTag = /<w:pgSz\b[^>]*>/.exec(inner)?.[0]
      const currentWidth = Number(xmlAttr(pgSzTag ?? '', 'w:w') ?? DOCX_PAPER_TWIPS.A4[0])
      const currentHeight = Number(xmlAttr(pgSzTag ?? '', 'w:h') ?? DOCX_PAPER_TWIPS.A4[1])
      const currentInfo = docxPaperOf(currentWidth, currentHeight)
      const paper =
        patch.paper ??
        (currentInfo.paper === 'custom' ? 'A4' : (currentInfo.paper as DocxPaperSize))
      const baseDims =
        patch.paper !== undefined || currentInfo.paper !== 'custom'
          ? DOCX_PAPER_TWIPS[paper]
          : ([currentWidth, currentHeight] as const)
      const orientation = patch.orientation ?? currentInfo.orientation
      let width = baseDims[0]
      let height = baseDims[1]
      if (orientation === 'landscape' && width < height) [width, height] = [height, width]
      if (orientation === 'portrait' && width > height) [width, height] = [height, width]
      const pgSzXml = `<w:pgSz w:w="${width}" w:h="${height}" w:orient="${orientation}"/>`
      inner = insertSectPrElement(inner, 'pgSz', pgSzXml, [
        'pgMar',
        'paperSrc',
        'pgBorders',
        'lnNumType',
        'pgNumType',
        'cols',
        'formProt',
        'vAlign',
        'noEndnote',
        'titlePg',
        'textDirection',
        'bidi',
        'rtlGutter',
        'docGrid',
        'printerSettings',
      ])

      if (hasMarginChange || hasMarginMetricsChange) {
        const marTag = /<w:pgMar\b[^>]*>/.exec(inner)?.[0]
        const currentMargins = parseDocxMarginAttrs(marTag)
        const margins =
          patch.margins ?? (patch.margin ? DOCX_MARGIN_TWIPS[patch.margin] : currentMargins)
        const metricOf = (name: string, fallback: number): number => {
          const raw = Number(xmlAttr(marTag ?? '', `w:${name}`) ?? '')
          return Number.isFinite(raw) && raw >= 0 ? raw : fallback
        }
        const headerMargin = patch.headerDistance ?? metricOf('header', 851)
        const footerMargin = patch.footerDistance ?? metricOf('footer', 992)
        const gutter = patch.gutter ?? metricOf('gutter', 0)
        const pgMarXml = `<w:pgMar w:top="${margins.top}" w:right="${margins.right}" w:bottom="${margins.bottom}" w:left="${margins.left}" w:header="${headerMargin}" w:footer="${footerMargin}" w:gutter="${gutter}"/>`
        if (pgMarXml)
          inner = insertSectPrElement(inner, 'pgMar', pgMarXml, [
            'paperSrc',
            'pgBorders',
            'lnNumType',
            'pgNumType',
            'cols',
            'formProt',
            'vAlign',
            'noEndnote',
            'titlePg',
            'textDirection',
            'bidi',
            'rtlGutter',
            'docGrid',
            'printerSettings',
          ])
      }

      if (hasPageBordersChange) {
        const borders = patch.pageBorders
        if (!borders || (!borders.top && !borders.right && !borders.bottom && !borders.left)) {
          inner = inner.replace(
            /<w:pgBorders\b[^>]*\/>|<w:pgBorders\b[^>]*>[\s\S]*?<\/w:pgBorders>/g,
            '',
          )
        } else {
          const color = borders.color.toUpperCase()
          const sideXml = (name: string, enabled: boolean): string =>
            enabled
              ? `<w:${name} w:val="${borders.style}" w:sz="${borders.size}" w:space="24" w:color="${color}"/>`
              : ''
          const pgBordersXml = `<w:pgBorders w:offsetFrom="page">${sideXml('top', borders.top)}${sideXml('right', borders.right)}${sideXml('bottom', borders.bottom)}${sideXml('left', borders.left)}</w:pgBorders>`
          inner = insertSectPrElement(inner, 'pgBorders', pgBordersXml, [
            'lnNumType',
            'pgNumType',
            'cols',
            'formProt',
            'vAlign',
            'noEndnote',
            'titlePg',
            'textDirection',
            'bidi',
            'rtlGutter',
            'docGrid',
            'printerSettings',
          ])
        }
      }

      if (hasLineNumberingChange) {
        if (!patch.lineNumbering) {
          inner = inner.replace(/<w:lnNumType\b[^>]*\/?>/g, '')
        } else {
          const ln = patch.lineNumbering
          const lnXml = `<w:lnNumType w:restart="${ln.restart}" w:countBy="${ln.countBy}" w:start="${ln.start}"/>`
          inner = insertSectPrElement(inner, 'lnNumType', lnXml, [
            'pgNumType',
            'cols',
            'formProt',
            'vAlign',
            'noEndnote',
            'titlePg',
            'textDirection',
            'bidi',
            'rtlGutter',
            'docGrid',
            'printerSettings',
          ])
        }
      }

      if (hasPageNumberStyleChange) {
        const existingTag = /<w:pgNumType\b[^>]*\/?>/.exec(inner)?.[0] ?? ''
        const existingAttrs = /^<w:pgNumType\b([^>]*?)\/?>$/.exec(existingTag)?.[1]?.trim() ?? ''
        const currentFormatRaw = xmlAttr(existingTag, 'w:fmt') ?? ''
        const currentFormat = DOCX_PAGE_NUMBER_FORMATS.includes(
          currentFormatRaw as DocxPageNumberFormat,
        )
          ? (currentFormatRaw as DocxPageNumberFormat)
          : 'decimal'
        const currentStartRaw = Number(xmlAttr(existingTag, 'w:start') ?? '')
        const currentStart =
          Number.isInteger(currentStartRaw) && currentStartRaw >= 1 && currentStartRaw <= 9999
            ? currentStartRaw
            : null
        const nextFormat = patch.pageNumberFormat ?? currentFormat
        const nextStart = patch.pageNumberStart !== undefined ? patch.pageNumberStart : currentStart
        let attrs = existingAttrs
          .replace(/\bw:fmt="[^"]*"/g, '')
          .replace(/\bw:start="[^"]*"/g, '')
          .replace(/\s+/g, ' ')
          .trim()
        if (nextFormat !== 'decimal') attrs = `${attrs} w:fmt="${nextFormat}"`.trim()
        if (nextStart !== null) attrs = `${attrs} w:start="${nextStart}"`.trim()
        if (!attrs) {
          inner = inner.replace(/<w:pgNumType\b[^>]*\/?>/g, '')
        } else {
          inner = insertSectPrElement(inner, 'pgNumType', `<w:pgNumType ${attrs}/>`, [
            'cols',
            'formProt',
            'vAlign',
            'noEndnote',
            'titlePg',
            'textDirection',
            'bidi',
            'rtlGutter',
            'docGrid',
            'printerSettings',
          ])
        }
      }

      if (hasVerticalAlignChange) {
        if (!patch.verticalAlignment || patch.verticalAlignment === 'top') {
          inner = inner.replace(/<w:vAlign\b[^>]*\/>|<w:vAlign\b[^>]*>[\s\S]*?<\/w:vAlign>/g, '')
        } else {
          inner = insertSectPrElement(
            inner,
            'vAlign',
            `<w:vAlign w:val="${patch.verticalAlignment}"/>`,
            [
              'noEndnote',
              'titlePg',
              'textDirection',
              'bidi',
              'rtlGutter',
              'docGrid',
              'printerSettings',
            ],
          )
        }
      }

      if (hasTitlePageChange) {
        if (patch.differentFirstPage) {
          inner = insertSectPrElement(inner, 'titlePg', '<w:titlePg/>', [
            'textDirection',
            'bidi',
            'rtlGutter',
            'docGrid',
            'printerSettings',
          ])
        } else {
          inner = inner.replace(/<w:titlePg\b[^>]*\/>|<w:titlePg\b[^>]*>[\s\S]*?<\/w:titlePg>/g, '')
        }
      }

      if (patch.columns !== undefined) {
        const existingCols = /<w:cols\b[^>]*>/.exec(inner)?.[0] ?? ''
        const space = xmlAttr(existingCols, 'w:space') ?? '425'
        const colsXml =
          patch.columns === 1
            ? `<w:cols w:space="${space}"/>`
            : `<w:cols w:num="${patch.columns}" w:space="${space}"/>`
        inner = insertSectPrElement(inner, 'cols', colsXml, [
          'formProt',
          'vAlign',
          'noEndnote',
          'titlePg',
          'textDirection',
          'bidi',
          'rtlGutter',
          'docGrid',
          'printerSettings',
        ])
      }

      updatedXml =
        updatedXml.slice(0, node.index) +
        open +
        inner +
        '</w:sectPr>' +
        updatedXml.slice(node.index + node.xml.length)
    }
  }

  const finalSects = docxSectPrNodes(updatedXml)
  let rebuiltXml = updatedXml
  for (let index = finalSects.length - 1; index >= 0; index -= 1) {
    if (index !== targetSectionIndex) continue
    const node = finalSects[index]
    if (!node) continue
    const openMatch = /^<w:sectPr\b[^>]*>/.exec(node.xml)
    if (!openMatch) continue
    const open = openMatch[0]
    let inner = node.xml.slice(open.length, -'</w:sectPr>'.length)
    if (hasHeaderChange) {
      inner = inner.replace(/<w:headerReference\b[^>]*w:type="default"[^>]*\/>/g, '')
      if (headerRid) {
        inner = insertSectPrReference(
          inner,
          'header',
          `<w:headerReference w:type="default" r:id="${headerRid}"/>`,
        )
      }
    }
    if (hasFooterChange) {
      inner = inner.replace(/<w:footerReference\b[^>]*w:type="default"[^>]*\/>/g, '')
      if (footerRid) {
        inner = insertSectPrReference(
          inner,
          'footer',
          `<w:footerReference w:type="default" r:id="${footerRid}"/>`,
        )
      }
    }
    if (hasTitlePageChange) {
      inner = inner.replace(/<w:headerReference\b[^>]*w:type="first"[^>]*\/>/g, '')
      inner = inner.replace(/<w:footerReference\b[^>]*w:type="first"[^>]*\/>/g, '')
      if (nextDifferentFirstPage && firstHeaderRid) {
        inner = insertSectPrReference(
          inner,
          'header',
          `<w:headerReference w:type="first" r:id="${firstHeaderRid}"/>`,
        )
      }
      if (nextDifferentFirstPage && firstFooterRid) {
        inner = insertSectPrReference(
          inner,
          'footer',
          `<w:footerReference w:type="first" r:id="${firstFooterRid}"/>`,
        )
      }
    }
    if (hasOddEvenChange) {
      inner = inner.replace(/<w:headerReference\b[^>]*w:type="even"[^>]*\/>/g, '')
      inner = inner.replace(/<w:footerReference\b[^>]*w:type="even"[^>]*\/>/g, '')
      if (nextDifferentOddEvenPages && evenHeaderRid) {
        inner = insertSectPrReference(
          inner,
          'header',
          `<w:headerReference w:type="even" r:id="${evenHeaderRid}"/>`,
        )
      }
      if (nextDifferentOddEvenPages && evenFooterRid) {
        inner = insertSectPrReference(
          inner,
          'footer',
          `<w:footerReference w:type="even" r:id="${evenFooterRid}"/>`,
        )
      }
    }
    rebuiltXml =
      rebuiltXml.slice(0, node.index) +
      open +
      inner +
      '</w:sectPr>' +
      rebuiltXml.slice(node.index + node.xml.length)
  }

  if (hasSectionHeadersFootersChange && patch.sectionHeadersFooters) {
    const sectionSlotDefs: readonly {
      readonly field:
        | 'header'
        | 'footer'
        | 'firstHeader'
        | 'firstFooter'
        | 'evenHeader'
        | 'evenFooter'
      readonly kind: 'header' | 'footer'
      readonly type: 'default' | 'first' | 'even'
    }[] = [
      { field: 'header', kind: 'header', type: 'default' },
      { field: 'footer', kind: 'footer', type: 'default' },
      { field: 'firstHeader', kind: 'header', type: 'first' },
      { field: 'firstFooter', kind: 'footer', type: 'first' },
      { field: 'evenHeader', kind: 'header', type: 'even' },
      { field: 'evenFooter', kind: 'footer', type: 'even' },
    ]
    const removeReferenceTag = (
      sectXml: string,
      kind: 'header' | 'footer',
      type: 'default' | 'first' | 'even',
    ): string =>
      sectXml.replace(
        new RegExp(`<w:${kind}Reference\\b[^>]*w:type="${type}"[^>]*/>`, 'g'),
        '',
      )
    const ridUsedInOtherSections = (rid: string, exceptIndex: number): boolean => {
      const nodes = docxSectPrNodes(rebuiltXml)
      return nodes.some(
        (item, idx) => idx !== exceptIndex && new RegExp(`r:id="${rid}"`).test(item.xml),
      )
    }
    const orderedPatches = [...patch.sectionHeadersFooters].sort(
      (left, right) => right.sectionIndex - left.sectionIndex,
    )
    for (const entry of orderedPatches) {
      const nodes = docxSectPrNodes(rebuiltXml)
      const node = nodes[entry.sectionIndex]
      if (!node) return { bytes: null, reason: 'xml-failed' }
      let sectXml = node.xml
      for (const slot of sectionSlotDefs) {
        const value = entry[slot.field]
        if (value === undefined) continue
        const ref = docxReferenceTag(sectXml, slot.kind, slot.type)
        const currentRid = ref ? xmlAttr(ref, 'r:id') : undefined
        if (value === null) {
          if (ref) sectXml = removeReferenceTag(sectXml, slot.kind, slot.type)
          if (
            currentRid &&
            !sectXml.includes(`r:id="${currentRid}"`) &&
            !ridUsedInOtherSections(currentRid, entry.sectionIndex)
          ) {
            removePartRelationship(currentRid, undefined)
          }
          continue
        }
        const ensured = ensureRelationship(slot.kind, currentRid)
        const existingXml = ensured.created
          ? undefined
          : await existingPartXml(ensured.rid, slot.kind)
        const plainText = docxHeaderFooterPlainText(value)
        const options: DocxHeaderFooterOptions = {
          paragraphs: value,
          pageNumber:
            slot.kind === 'footer' && existingXml
              ? docxHeaderFooterHasPageNumber(existingXml)
              : false,
          watermark:
            slot.kind === 'header' && slot.type === 'default' && existingXml
              ? docxHeaderFooterWatermark(existingXml)
              : undefined,
        }
        zip.file(
          ensured.path,
          rewriteHeaderFooterPartXml(existingXml, slot.kind, plainText, options),
        )
        if (ensured.rid !== currentRid) {
          sectXml = removeReferenceTag(sectXml, slot.kind, slot.type)
          const openMatch = /^<w:sectPr\b[^>]*>/.exec(sectXml)
          if (!openMatch) return { bytes: null, reason: 'xml-failed' }
          const inner = sectXml.slice(
            openMatch[0].length,
            sectXml.length - '</w:sectPr>'.length,
          )
          const nextInner = insertSectPrReference(
            inner,
            slot.kind,
            `<w:${slot.kind}Reference w:type="${slot.type}" r:id="${ensured.rid}"/>`,
          )
          sectXml = `${openMatch[0]}${nextInner}</w:sectPr>`
        }
      }
      rebuiltXml =
        rebuiltXml.slice(0, node.index) + sectXml + rebuiltXml.slice(node.index + node.xml.length)
    }
  }

  if (hasBackgroundChange) {
    let nextXml = rebuiltXml.replace(
      /<w:background\b[^>]*\/>|<w:background\b[^>]*>[\s\S]*?<\/w:background>/g,
      '',
    )
    if (patch.backgroundColor) {
      const open = /<w:document\b[^>]*>/.exec(nextXml)
      if (!open) return { bytes: null, reason: 'xml-failed' }
      const color = patch.backgroundColor.toUpperCase()
      const insertAt = open.index + open[0].length
      nextXml = `${nextXml.slice(0, insertAt)}<w:background w:color="${color}"/>${nextXml.slice(insertAt)}`
    }
    rebuiltXml = nextXml
  }

  if (hasOddEvenChange || hasMirrorMarginsChange) {
    let nextSettings = originalSettingsXml
    if (hasOddEvenChange) {
      nextSettings = docxUpdateSettingFlag(
        nextSettings,
        'evenAndOddHeaders',
        nextDifferentOddEvenPages,
      )
    }
    if (hasMirrorMarginsChange) {
      nextSettings = docxUpdateSettingFlag(
        nextSettings,
        'mirrorMargins',
        patch.mirrorMargins === true,
      )
    }
    if (nextSettings) {
      zip.file(settingsPath, nextSettings)
      if (!new RegExp(`<Relationship\\b[^>]*Type="${DOCX_SETTINGS_REL_TYPE}"`).test(relsXml)) {
        if (relsXml) {
          const rid = nextRelationshipId(relsXml)
          const relation = `<Relationship Id="${rid}" Type="${DOCX_SETTINGS_REL_TYPE}" Target="settings.xml"/>`
          if (relsXml.includes('</Relationships>')) {
            relsXml = relsXml.replace('</Relationships>', `${relation}</Relationships>`)
          }
        } else {
          const rid = nextRelationshipId(relsXml)
          relsXml =
            '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
            '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
            `<Relationship Id="${rid}" Type="${DOCX_SETTINGS_REL_TYPE}" Target="settings.xml"/>` +
            '</Relationships>'
        }
      }
      typesXml = ensureContentTypeOverride(
        typesXml,
        '/word/settings.xml',
        DOCX_SETTINGS_CONTENT_TYPE,
      )
    }
  }

  zip.file('word/document.xml', rebuiltXml)
  if (relsXml && relsXml !== originalRelsXml) {
    zip.file('word/_rels/document.xml.rels', relsXml)
  }
  if (typesXml && typesEntry) zip.file('[Content_Types].xml', typesXml)
  const bytes = await zip.generateAsync({ type: 'uint8array' })
  return { bytes, changedPageLayout: true }
}

interface DocxNumberingInfo {
  readonly numFormats: ReadonlyMap<number, readonly string[]>
  readonly maxNumId: number
  readonly maxAbstractNumId: number
}

function parseDocxNumberingInfo(xml: string | undefined): DocxNumberingInfo {
  if (!xml) return { numFormats: new Map(), maxNumId: 0, maxAbstractNumId: -1 }
  const abstracts = new Map<number, string[]>()
  let maxAbstractNumId = -1
  for (const match of xml.matchAll(
    /<w:abstractNum\b[^>]*w:abstractNumId="(\d+)"[^>]*>([\s\S]*?)<\/w:abstractNum>/g,
  )) {
    const id = Number(match[1])
    if (!Number.isFinite(id)) continue
    maxAbstractNumId = Math.max(maxAbstractNumId, id)
    const lvls = new Array<string>(9).fill('decimal')
    for (const lvl of match[2]!.matchAll(/<w:lvl\b[^>]*w:ilvl="(\d+)"[^>]*>([\s\S]*?)<\/w:lvl>/g)) {
      const level = Number(lvl[1])
      const fmt = /<w:numFmt\b[^>]*w:val="([^"]*)"/.exec(lvl[2]!)?.[1]
      if (Number.isInteger(level) && level >= 0 && level < 9 && fmt) lvls[level] = fmt
    }
    abstracts.set(id, lvls)
  }
  const numFormats = new Map<number, readonly string[]>()
  let maxNumId = 0
  for (const match of xml.matchAll(/<w:num\b[^>]*w:numId="(\d+)"[^>]*>([\s\S]*?)<\/w:num>/g)) {
    const id = Number(match[1])
    if (!Number.isFinite(id)) continue
    maxNumId = Math.max(maxNumId, id)
    const abstractId = /<w:abstractNumId\b[^>]*w:val="(\d+)"\/>/.exec(match[2]!)?.[1]
    if (abstractId !== undefined) {
      numFormats.set(id, abstracts.get(Number(abstractId)) ?? new Array<string>(9).fill('decimal'))
    }
  }
  return { numFormats, maxNumId, maxAbstractNumId }
}

function docxListInfoOf(
  pPr: string,
  numbering: DocxNumberingInfo,
): { readonly type: 'bullet' | 'ordered'; readonly level: number } | null {
  const numPr = /<w:numPr>([\s\S]*?)<\/w:numPr>/.exec(pPr)?.[1]
  if (!numPr) return null
  const rawNumId = /<w:numId\b[^>]*w:val="(\d+)"/.exec(numPr)?.[1]
  if (rawNumId === undefined) return null
  const numId = Number(rawNumId)
  if (!Number.isFinite(numId) || numId === 0) return null
  const rawLevel = /<w:ilvl\b[^>]*w:val="(\d+)"/.exec(numPr)?.[1]
  const level = Math.max(0, Math.min(8, Number(rawLevel ?? 0) || 0))
  const format = numbering.numFormats.get(numId)?.[level] ?? 'bullet'
  return { type: format === 'bullet' ? 'bullet' : 'ordered', level }
}

export async function extractDocxEditorSeed(data: Uint8Array): Promise<{
  readonly html: string
  readonly paragraphs: string[]
  /**
   * 正文段落在 paragraphs 中的下标（不含表格单元格里的段落）。
   * RN 端据此只把正文段落列成段落输入框，表格单元格交给表格区单独编辑。
   */
  readonly bodyParagraphIndexes: readonly number[]
  /** 与 paragraphs 一一对应的段落对齐；未显式设置时记为 'left'。 */
  readonly paragraphAligns: readonly DocxParagraphAlign[]
  /** 与 paragraphs 一一对应的整段文字格式摘要（段落内全部文字 run 都启用才算启用）。 */
  readonly paragraphMarks: readonly DocxParagraphMarks[]
  /** 与 paragraphs 一一对应的整段文字字号/颜色摘要。 */
  readonly paragraphTextStyles: readonly DocxParagraphTextStyle[]
  readonly images: readonly DocxEditableImage[]
  readonly tables: readonly DocxEditableTable[]
  readonly pageLayout: DocxPageLayout
  readonly sectionCount: number
  readonly reason?: DocxPatchReason
}> {
  const loaded = await loadDocumentXml(data)
  if ('reason' in loaded) {
    return {
      html: '',
      paragraphs: [],
      bodyParagraphIndexes: [],
      paragraphAligns: [],
      paragraphMarks: [],
      paragraphTextStyles: [],
      images: [],
      tables: [],
      pageLayout: EMPTY_DOCX_PAGE_LAYOUT,
      sectionCount: 0,
      reason: loaded.reason,
    }
  }
  const { zip, xml } = loaded
  const pageLayout = await readDocxPageLayout(zip, xml)
  const sectionCount = docxSectPrNodes(xml).length
  const hyperlinkRelations = await readDocxHyperlinkRelationships(zip)
  const nodes = parseParagraphs(xml).filter((node) => node.text.trim().length > 0)
  const images = await extractDocxImages(zip, xml)
  const tables = extractDocxTables(xml)
  const tableRegions = documentTableRegions(xml)
  const bodyParagraphIndexes = nodes
    .map((_, index) => index)
    .filter((index) => {
      const node = nodes[index]!
      return !tableRegions.some((region) => node.start >= region.start && node.start < region.end)
    })
  if (nodes.length === 0) {
    if (images.length > 0 || tables.length > 0) {
      return {
        html: '',
        paragraphs: [],
        bodyParagraphIndexes: [],
        paragraphAligns: [],
        paragraphMarks: [],
        paragraphTextStyles: [],
        images,
        tables,
        pageLayout,
        sectionCount,
      }
    }
    return {
      html: '',
      paragraphs: [],
      bodyParagraphIndexes: [],
      paragraphAligns: [],
      paragraphMarks: [],
      paragraphTextStyles: [],
      images,
      tables,
      pageLayout,
      sectionCount,
      reason: 'empty-document',
    }
  }

  const paragraphs = nodes.map((node) => node.text)
  const paragraphAligns: DocxParagraphAlign[] = []
  const paragraphMarks: DocxParagraphMarks[] = []
  const paragraphTextStyles: DocxParagraphTextStyle[] = []
  const numbering = parseDocxNumberingInfo(await zip.file('word/numbering.xml')?.async('string'))
  const out: string[] = []
  const listStack: Array<{ tag: 'ul' | 'ol'; itemOpen: boolean }> = []
  const closeTopItem = () => {
    const top = listStack[listStack.length - 1]
    if (top?.itemOpen) {
      out.push('</li>')
      top.itemOpen = false
    }
  }
  for (const node of nodes) {
    const maskedNode = maskDocxTextboxes(node.xml)
    paragraphMarks.push(paragraphMarksOf(maskedNode))
    paragraphTextStyles.push(paragraphTextStyleOf(maskedNode))
    const pPr = /<w:pPr>[\s\S]*?<\/w:pPr>/.exec(maskedNode)?.[0] ?? ''
    const heading = headingLevelOf(pPr)
    const align = alignmentOf(pPr)
    paragraphAligns.push(align ?? 'left')
    const styleParts: string[] = []
    if (align) styleParts.push(`text-align:${align}`)

    const spacing = /<w:spacing\b([^>]*)\/>/.exec(pPr)?.[1] ?? ''
    const line = /w:line="([0-9.]+)"/.exec(spacing)?.[1]
    const lineRule = /w:lineRule="([^"]*)"/.exec(spacing)?.[1]
    if (line && (!lineRule || lineRule === 'auto')) {
      const ratio = Number(line) / 240
      if (Number.isFinite(ratio) && ratio > 0) {
        styleParts.push(`line-height:${Math.round(ratio * 100) / 100}`)
      }
    }
    const before = /w:before="([0-9.]+)"/.exec(spacing)?.[1]
    if (before) {
      const pt = Number(before) / 20
      if (pt > 0) styleParts.push(`margin-top:${pt}pt`)
    }
    const after = /w:after="([0-9.]+)"/.exec(spacing)?.[1]
    if (after) {
      const pt = Number(after) / 20
      if (pt > 0) styleParts.push(`margin-bottom:${pt}pt`)
    }
    const ind = /<w:ind\b([^>]*)\/>/.exec(pPr)?.[1] ?? ''
    const firstLineChars = /w:firstLineChars="([0-9.]+)"/.exec(ind)?.[1]
    if (firstLineChars && Number(firstLineChars) > 0) {
      styleParts.push(`text-indent:${Number(firstLineChars) / 100}em`)
    }
    if (/<w:pageBreakBefore\b/.test(pPr)) styleParts.push('break-before:page')

    let inner = paragraphInnerHtml(node.xml, hyperlinkRelations)
    if (!inner) inner = escapeHtml(node.text).replace(/\n/g, '<br>')
    const style = styleParts.length > 0 ? ` style="${styleParts.join(';')}"` : ''
    const listInfo = docxListInfoOf(pPr, numbering)
    if (!listInfo) {
      while (listStack.length > 0) {
        closeTopItem()
        const top = listStack.pop()!
        out.push(`</${top.tag}>`)
      }
      const tag = heading ? `h${heading}` : 'p'
      out.push(`<${tag}${style}>${inner}</${tag}>`)
      continue
    }
    const listTag = listInfo.type === 'bullet' ? 'ul' : 'ol'
    if (listStack.length === 0) {
      out.push(`<${listTag}>`)
      listStack.push({ tag: listTag, itemOpen: false })
    } else {
      const targetDepth = Math.min(listInfo.level, listStack.length)
      while (listStack.length > targetDepth + 1) {
        closeTopItem()
        const top = listStack.pop()!
        out.push(`</${top.tag}>`)
      }
      if (listStack.length === targetDepth) {
        out.push(`<${listTag}>`)
        listStack.push({ tag: listTag, itemOpen: false })
      } else {
        closeTopItem()
        const top = listStack[listStack.length - 1]!
        if (top.tag !== listTag) {
          listStack.pop()
          out.push(`</${top.tag}>`)
          out.push(`<${listTag}>`)
          listStack.push({ tag: listTag, itemOpen: false })
        }
      }
    }
    out.push('<li>')
    listStack[listStack.length - 1]!.itemOpen = true
    out.push(`<p${style}>${inner}</p>`)
  }
  while (listStack.length > 0) {
    closeTopItem()
    const top = listStack.pop()!
    out.push(`</${top.tag}>`)
  }
  const html = out.join('')
  return {
    html,
    paragraphs,
    bodyParagraphIndexes,
    paragraphAligns,
    paragraphMarks,
    paragraphTextStyles,
    images,
    tables,
    pageLayout,
    sectionCount,
  }
}

function styleMarkValue(el: Element, style: CSSStyleDeclaration): boolean | undefined {
  const tag = el.tagName.toLowerCase()
  if (tag === 'strong' || tag === 'b') return true
  const weight = style.fontWeight
  if (weight === 'bold' || Number(weight) >= 600) return true
  return undefined
}

function styleItalicValue(el: Element, style: CSSStyleDeclaration): boolean | undefined {
  const tag = el.tagName.toLowerCase()
  if (tag === 'em' || tag === 'i') return true
  if (style.fontStyle === 'italic' || style.fontStyle === 'oblique') return true
  return undefined
}

function styleDecoration(el: Element, style: CSSStyleDeclaration): boolean | undefined {
  const tag = el.tagName.toLowerCase()
  if (tag === 'u') return true
  if (
    style.textDecorationLine.includes('underline') ||
    style.textDecoration.includes('underline')
  ) {
    return true
  }
  return undefined
}

function styleStrike(el: Element, style: CSSStyleDeclaration): boolean | undefined {
  const tag = el.tagName.toLowerCase()
  if (tag === 's' || tag === 'strike' || tag === 'del') return true
  if (
    style.textDecorationLine.includes('line-through') ||
    style.textDecoration.includes('line-through')
  ) {
    return true
  }
  return undefined
}

const BLOCK_TAGS = new Set(['p', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'pre'])

/** 编辑器 HTML 中可承载查找匹配的块级元素选择器；匹配按块级段落逐段进行，不跨段落。 */
const FIND_BLOCK_SELECTOR = 'p,li,h1,h2,h3,h4,h5,h6,blockquote,td,th'

interface EditorTextMatch {
  readonly start: number
  readonly length: number
}

interface EditorBlockMatch {
  readonly nodes: Array<{ node: Text; start: number; originalLength: number }>
  readonly matches: readonly EditorTextMatch[]
}

/**
 * 跨内联样式节点汇总每个块级元素内的文本节点与命中位置；
 * 查找计数与全部替换共用同一份匹配口径，避免两处规则漂移。
 */
function enumerateEditorBlockMatches(
  doc: Document,
  search: string,
  matchCase: boolean,
): EditorBlockMatch[] {
  const blockElements = Array.from(doc.body.querySelectorAll(FIND_BLOCK_SELECTOR)).filter(
    (element) => !element.querySelector(FIND_BLOCK_SELECTOR),
  )
  const blocks: Element[] = blockElements.length > 0 ? blockElements : [doc.body]
  const needle = matchCase ? search : search.toLocaleLowerCase()

  return blocks.map((block) => {
    const walker = doc.createTreeWalker(block, NodeFilter.SHOW_TEXT)
    const nodes: Array<{ node: Text; start: number; originalLength: number }> = []
    let text = ''
    let current = walker.nextNode()
    while (current) {
      const node = current as Text
      if (node.data.length > 0) {
        nodes.push({ node, start: text.length, originalLength: node.data.length })
        text += node.data
      }
      current = walker.nextNode()
    }
    const haystack = matchCase ? text : text.toLocaleLowerCase()
    const matches: EditorTextMatch[] = []
    let from = 0
    while (from <= haystack.length - needle.length) {
      const index = haystack.indexOf(needle, from)
      if (index < 0) break
      matches.push({ start: index, length: search.length })
      from = index + needle.length
    }
    return { nodes, matches }
  })
}

interface EditorGlobalNode {
  readonly node: Text
  readonly start: number
  readonly end: number
}

function enumerateEditorGlobalMatches(
  doc: Document,
  search: string,
  matchCase: boolean,
): { readonly nodes: EditorGlobalNode[]; readonly matches: readonly EditorTextMatch[] } {
  const blocks = enumerateEditorBlockMatches(doc, search, matchCase)
  const nodes: EditorGlobalNode[] = []
  let combined = ''
  for (const block of blocks) {
    for (const item of block.nodes) {
      const start = combined.length
      combined += item.node.data
      nodes.push({ node: item.node, start, end: combined.length })
    }
  }
  const needle = matchCase ? search : search.toLocaleLowerCase()
  if (!needle) return { nodes, matches: [] }
  const haystack = matchCase ? combined : combined.toLocaleLowerCase()
  const matches: EditorTextMatch[] = []
  let from = 0
  while (from <= haystack.length - needle.length) {
    const index = haystack.indexOf(needle, from)
    if (index < 0) break
    matches.push({ start: index, length: search.length })
    from = index + needle.length
  }
  return { nodes, matches }
}

/** 解析编辑器 HTML；环境不提供 DOMParser 时返回 null，调用方按空结果处理。 */
function parseEditorDocument(html: string): Document | null {
  if (typeof DOMParser === 'undefined') return null
  return new DOMParser().parseFromString(html, 'text/html')
}

export interface DocxTextReplaceResult {
  readonly html: string
  readonly count: number
}

/**
 * 统计编辑器 HTML 中命中搜索词的数量（不改动原 HTML）；
 * 按块级段落逐段处理，不跨段落匹配；可区分大小写。
 */
export function countDocxEditorMatches(
  html: string,
  search: string,
  options: { readonly matchCase?: boolean } = {},
): number {
  if (!search) return 0
  const doc = parseEditorDocument(html)
  if (!doc) return 0
  return enumerateEditorGlobalMatches(doc, search, options.matchCase === true).matches.length
}

export function replaceDocxEditorText(
  html: string,
  search: string,
  replacement: string,
  options: { readonly matchCase?: boolean } = {},
): DocxTextReplaceResult {
  if (!search) return { html, count: 0 }
  const doc = parseEditorDocument(html)
  if (!doc) return { html, count: 0 }
  const { nodes, matches } = enumerateEditorGlobalMatches(doc, search, options.matchCase === true)
  if (nodes.length === 0 || matches.length === 0) return { html, count: 0 }
  const locate = (offset: number): { index: number; offset: number } => {
    for (let index = 0; index < nodes.length; index += 1) {
      const item = nodes[index]!
      if (offset >= item.start && offset < item.end) return { index, offset: offset - item.start }
    }
    const lastIndex = nodes.length - 1
    return { index: lastIndex, offset: (nodes[lastIndex]?.node.data.length ?? 1) - 1 }
  }
  for (let matchIndex = matches.length - 1; matchIndex >= 0; matchIndex -= 1) {
    const match = matches[matchIndex]!
    const start = locate(match.start)
    const end = locate(match.start + match.length - 1)
    const startNode = nodes[start.index]!.node
    const endNode = nodes[end.index]!.node
    if (start.index === end.index) {
      const data = startNode.data
      startNode.data = data.slice(0, start.offset) + replacement + data.slice(end.offset + 1)
      continue
    }
    startNode.data = startNode.data.slice(0, start.offset) + replacement
    endNode.data = endNode.data.slice(end.offset + 1)
    for (let index = start.index + 1; index < end.index; index += 1) {
      nodes[index]!.node.data = ''
    }
  }
  return { html: doc.body.innerHTML, count: matches.length }
}

export function parseEditorHtmlToParagraphs(html: string): DocxEditorParagraph[] {
  if (typeof DOMParser === 'undefined') return []
  const doc = new DOMParser().parseFromString(html, 'text/html')
  const paragraphs: DocxEditorParagraph[] = []

  const collectRuns = (el: Element): DocxEditorRun[] => {
    const runs: DocxEditorRun[] = []
    const sameRunFormat = (
      a: Omit<DocxEditorRun, 'text'>,
      b: Omit<DocxEditorRun, 'text'>,
    ): boolean =>
      !!a.bold === !!b.bold &&
      !!a.italic === !!b.italic &&
      !!a.underline === !!b.underline &&
      !!a.strike === !!b.strike &&
      !!a.superscript === !!b.superscript &&
      !!a.subscript === !!b.subscript &&
      a.fontSize === b.fontSize &&
      a.fontFamily === b.fontFamily &&
      a.color === b.color &&
      a.highlight === b.highlight &&
      a.hyperlink === b.hyperlink
    const push = (text: string, marks: Partial<DocxEditorRun>): void => {
      if (!text) return
      const prev = runs[runs.length - 1]
      if (prev && sameRunFormat(prev, marks)) {
        runs[runs.length - 1] = { ...prev, text: prev.text + text }
      } else {
        runs.push({ text, ...marks })
      }
    }

    const walk = (node: Node, inherited: Omit<DocxEditorRun, 'text'>): void => {
      if (node.nodeType === Node.TEXT_NODE) {
        push(node.textContent ?? '', inherited)
        return
      }
      if (node.nodeType !== Node.ELEMENT_NODE) return
      const element = node as Element
      const tag = element.tagName.toLowerCase()
      if (tag === 'br') {
        push('\n', inherited)
        return
      }
      if (tag === 'img') return
      const style = (element as HTMLElement).style
      const fontSize = parseFontSizePt(style.fontSize) ?? inherited.fontSize
      const fontFamily = firstFontFamily(style.fontFamily) ?? inherited.fontFamily
      const color = normalizeColor(style.color) ?? inherited.color
      const highlight = normalizeColor(style.backgroundColor) ?? inherited.highlight
      const isSup = tag === 'sup' || style.verticalAlign === 'super'
      const isSub = tag === 'sub' || style.verticalAlign === 'sub'
      const superscript = isSup ? true : isSub ? false : inherited.superscript
      const subscript = isSub ? true : isSup ? false : inherited.subscript
      const hyperlink =
        tag === 'a'
          ? (normalizeDocxHyperlink(element.getAttribute('href')) ?? inherited.hyperlink)
          : inherited.hyperlink
      const next = {
        bold: inherited.bold || styleMarkValue(element, style) || undefined,
        italic: inherited.italic || styleItalicValue(element, style) || undefined,
        underline: inherited.underline || styleDecoration(element, style) || undefined,
        strike: inherited.strike || styleStrike(element, style) || undefined,
        superscript: superscript || undefined,
        subscript: subscript || undefined,
        fontSize,
        fontFamily,
        color,
        highlight,
        hyperlink,
      }
      for (const child of Array.from(element.childNodes)) walk(child, next)
    }
    for (const child of Array.from(el.childNodes)) walk(child, {})
    return runs
  }

  interface BlockContext {
    heading?: 1 | 2 | 3
    align?: DocxEditorParagraph['align']
    list?: 'bullet' | 'ordered'
    ordinal?: number
    listLevel?: number
    quote?: boolean
  }

  const addBlock = (el: Element, options: BlockContext = {}): void => {
    const runs = collectRuns(el)
    const text = runs.map((run) => run.text).join('')
    if (!text.trim()) return
    let align = options.align
    const rawAlign = (el as HTMLElement).style.textAlign
    if (
      !align &&
      (rawAlign === 'center' ||
        rawAlign === 'right' ||
        rawAlign === 'left' ||
        rawAlign === 'justify')
    ) {
      align = rawAlign
    }
    const blockStyle = (el as HTMLElement).style
    paragraphs.push({
      text,
      runs,
      heading: options.heading,
      align,
      list: options.list,
      ordinal: options.ordinal,
      listLevel: options.listLevel,
      quote: options.quote,
      lineHeight: parseLineHeight(blockStyle.lineHeight),
      spaceBefore: parseLengthPt(blockStyle.marginTop),
      spaceAfter: parseLengthPt(blockStyle.marginBottom),
      firstLineIndent: parseIndentChars(blockStyle.textIndent),
      pageBreakBefore:
        blockStyle.breakBefore === 'page' || el.getAttribute('data-page-break-before') === 'true'
          ? true
          : undefined,
    })
  }

  const visit = (el: Element, context: BlockContext = {}): void => {
    const tag = el.tagName.toLowerCase()
    if (tag === 'ul' || tag === 'ol') {
      const depth = Math.min(8, (context.listLevel ?? -1) + 1)
      let ordinal = 0
      for (const child of Array.from(el.children)) {
        ordinal += 1
        visit(child, {
          ...context,
          list: tag === 'ol' ? 'ordered' : 'bullet',
          ordinal: tag === 'ol' ? ordinal : undefined,
          listLevel: depth,
        })
      }
      return
    }
    if (tag === 'li' || tag === 'blockquote' || tag === 'div') {
      const nextContext: BlockContext = tag === 'blockquote' ? { ...context, quote: true } : context
      const innerBlocks = Array.from(el.children).filter((child) => {
        const childTag = child.tagName.toLowerCase()
        return BLOCK_TAGS.has(childTag) || childTag === 'ul' || childTag === 'ol'
      })
      if (innerBlocks.length > 0) {
        for (const child of innerBlocks) visit(child, nextContext)
      } else {
        addBlock(el, nextContext)
      }
      return
    }
    if (BLOCK_TAGS.has(tag)) {
      const headingMatch = /^h([1-6])$/.exec(tag)
      const heading = headingMatch ? (Math.min(3, Number(headingMatch[1])) as 1 | 2 | 3) : undefined
      addBlock(el, { ...context, heading: heading ?? context.heading })
      return
    }
    if (tag === 'table') {
      for (const cell of Array.from(el.querySelectorAll('td,th'))) {
        const cellBlocks = Array.from(cell.children).filter((child) =>
          BLOCK_TAGS.has(child.tagName.toLowerCase()),
        )
        if (cellBlocks.length > 0) {
          for (const child of cellBlocks) visit(child, context)
        } else {
          addBlock(cell, context)
        }
      }
      return
    }
    for (const child of Array.from(el.children)) visit(child, context)
  }

  for (const child of Array.from(doc.body.children)) visit(child)
  return paragraphs
}

function removeWordTag(xml: string, name: string): string {
  const pattern = new RegExp(
    `<w:${name}(?:\\s[^>]*)?/>|<w:${name}(?:\\s[^>]*)?>[\\s\\S]*?</w:${name}>`,
    'g',
  )
  return xml.replace(pattern, '')
}

function applyMark(xml: string, name: string, enabled: boolean, extra = ''): string {
  const cleaned = removeWordTag(xml, name)
  if (!enabled) return cleaned
  return `${cleaned}<w:${name}${extra}/>`
}

function parseWordAttrs(raw: string): Record<string, string> {
  const attrs: Record<string, string> = {}
  for (const match of raw.matchAll(/w:([A-Za-z0-9]+)="([^"]*)"/g)) {
    attrs[match[1]!] = match[2]!
  }
  return attrs
}

function escapeXmlAttr(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

function serializeWordAttrs(attrs: Record<string, string>): string {
  return Object.entries(attrs)
    .map(([name, value]) => ` w:${name}="${escapeXmlAttr(value)}"`)
    .join('')
}

interface DocxNumberingPlan {
  readonly info: DocxNumberingInfo
  readonly bulletNumId: number
  readonly orderedNumId: number
  readonly bulletAbstractId: number
  readonly orderedAbstractId: number
}

function docxNumberingPlanOf(info: DocxNumberingInfo): DocxNumberingPlan {
  return {
    info,
    bulletNumId: info.maxNumId + 1,
    orderedNumId: info.maxNumId + 2,
    bulletAbstractId: info.maxAbstractNumId + 1,
    orderedAbstractId: info.maxAbstractNumId + 2,
  }
}

interface DocxHyperlinkPlan {
  readonly urlToRid: Map<string, string>
  nextRid: number
  readonly usedUrls: Set<string>
}

function docxHyperlinkPlanOf(relsXml: string | undefined): DocxHyperlinkPlan {
  const urlToRid = new Map<string, string>()
  let maxRid = 0
  for (const match of (relsXml ?? '').matchAll(/<Relationship\b[^>]*\/>/g)) {
    const tag = match[0]
    const id = xmlAttr(tag, 'Id')
    if (!id) continue
    const numeric = /^rId(\d+)$/.exec(id)
    if (numeric) maxRid = Math.max(maxRid, Number(numeric[1]))
    if (!tag.includes('/hyperlink') || !/TargetMode="External"/i.test(tag)) continue
    const target = normalizeDocxHyperlink(xmlAttr(tag, 'Target'))
    if (target && !urlToRid.has(target)) urlToRid.set(target, id)
  }
  return { urlToRid, nextRid: maxRid + 1, usedUrls: new Set() }
}

function hyperlinkRidFor(plan: DocxHyperlinkPlan, raw: string | undefined): string | undefined {
  const url = normalizeDocxHyperlink(raw)
  if (!url) return undefined
  plan.usedUrls.add(url)
  const existing = plan.urlToRid.get(url)
  if (existing) return existing
  const rid = `rId${plan.nextRid}`
  plan.nextRid += 1
  plan.urlToRid.set(url, rid)
  return rid
}

async function ensureDocxHyperlinkRelationships(
  data: Uint8Array,
  plan: DocxHyperlinkPlan,
): Promise<Uint8Array | null> {
  if (plan.usedUrls.size === 0) return data
  try {
    const { default: JSZipImpl } = await import('jszip')
    const zip = await JSZipImpl.loadAsync(data)
    let rels =
      (await zip.file('word/_rels/document.xml.rels')?.async('string')) ??
      '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"></Relationships>'
    let changed = false
    for (const url of plan.usedUrls) {
      const rid = plan.urlToRid.get(url)
      if (!rid || rels.includes(`Id="${rid}"`)) continue
      rels = rels.replace(
        '</Relationships>',
        `<Relationship Id="${rid}" Type="${DOCX_HYPERLINK_REL_TYPE}" Target="${escapeXmlAttr(url)}" TargetMode="External"/></Relationships>`,
      )
      changed = true
    }
    if (!changed) return data
    zip.file('word/_rels/document.xml.rels', rels)
    return await zip.generateAsync({ type: 'uint8array', compression: 'DEFLATE' })
  } catch {
    return null
  }
}

function applyListNumbering(
  pPr: string,
  paragraph: DocxEditorParagraph,
  plan: DocxNumberingPlan,
): string {
  if (!paragraph.list) return removeWordTag(pPr, 'numPr')
  const level = Math.max(0, Math.min(8, paragraph.listLevel ?? 0))
  let numId = paragraph.list === 'bullet' ? plan.bulletNumId : plan.orderedNumId
  const existing = docxListInfoOf(pPr, plan.info)
  if (existing && existing.type === paragraph.list && existing.level === level) {
    const rawId = /<w:numId\b[^>]*w:val="(\d+)"/.exec(pPr)?.[1]
    if (rawId !== undefined && Number(rawId) > 0) numId = Number(rawId)
  }
  const numPr = `<w:numPr><w:ilvl w:val="${level}"/><w:numId w:val="${numId}"/></w:numPr>`
  const cleaned = removeWordTag(pPr, 'numPr')
  if (cleaned) return cleaned.replace(/<\/w:pPr>$/, `${numPr}</w:pPr>`)
  return `<w:pPr>${numPr}</w:pPr>`
}

function buildAbstractNumXml(id: number, name: string, bullet: boolean): string {
  const bulletChars = ['•', '◦', '▪', '▫', '‣', '∙', '●', '○', '■']
  let lvls = ''
  for (let level = 0; level < 9; level += 1) {
    const left = 720 + level * 360
    const format = bullet ? 'bullet' : 'decimal'
    const text = bullet ? bulletChars[level]! : `%${level + 1}.`
    lvls +=
      `<w:lvl w:ilvl="${level}"><w:start w:val="1"/><w:numFmt w:val="${format}"/>` +
      `<w:lvlText w:val="${text}"/><w:lvlJc w:val="left"/>` +
      `<w:pPr><w:ind w:left="${left}" w:hanging="360"/></w:pPr>` +
      `<w:rPr><w:rFonts w:ascii="HarmonyOS Sans SC" w:hAnsi="HarmonyOS Sans SC" w:eastAsia="HarmonyOS Sans SC" w:cs="HarmonyOS Sans SC"/></w:rPr></w:lvl>`
  }
  return (
    `<w:abstractNum w:abstractNumId="${id}">` +
    `<w:multiLevelType w:val="${bullet ? 'hybridMultilevel' : 'multilevel'}"/>` +
    `<w:name w:val="${escapeXmlAttr(name)}"/>${lvls}</w:abstractNum>`
  )
}

function buildNumberingXml(existing: string | undefined, plan: DocxNumberingPlan): string {
  const abstracts =
    buildAbstractNumXml(plan.bulletAbstractId, 'IHUI Bullet', true) +
    buildAbstractNumXml(plan.orderedAbstractId, 'IHUI Ordered', false)
  const nums =
    `<w:num w:numId="${plan.bulletNumId}"><w:abstractNumId w:val="${plan.bulletAbstractId}"/></w:num>` +
    `<w:num w:numId="${plan.orderedNumId}"><w:abstractNumId w:val="${plan.orderedAbstractId}"/></w:num>`
  if (!existing) {
    return (
      '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      `<w:numbering xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">${abstracts}${nums}</w:numbering>`
    )
  }
  let next = existing
  const numIndex = next.search(/<w:num\b/)
  if (numIndex >= 0) next = `${next.slice(0, numIndex)}${abstracts}${next.slice(numIndex)}`
  else next = next.replace('</w:numbering>', `${abstracts}</w:numbering>`)
  const cleanupIndex = next.indexOf('<w:numIdMacAtCleanup')
  if (cleanupIndex >= 0) {
    next = `${next.slice(0, cleanupIndex)}${nums}${next.slice(cleanupIndex)}`
  } else {
    next = next.replace('</w:numbering>', `${nums}</w:numbering>`)
  }
  return next
}

async function ensureDocxNumberingPart(
  data: Uint8Array,
  plan: DocxNumberingPlan,
): Promise<Uint8Array | null> {
  const loaded = await loadDocumentXml(data)
  if ('reason' in loaded) return null
  const { zip } = loaded
  try {
    const existingEntry = zip.file('word/numbering.xml')
    const existing = existingEntry ? await existingEntry.async('string') : undefined
    zip.file('word/numbering.xml', buildNumberingXml(existing, plan))
    let rels =
      (await zip.file('word/_rels/document.xml.rels')?.async('string')) ??
      '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"></Relationships>'
    if (!rels.includes('/relationships/numbering')) {
      let maxRid = 0
      for (const match of rels.matchAll(/Id="rId(\d+)"/g)) {
        maxRid = Math.max(maxRid, Number(match[1]))
      }
      rels = rels.replace(
        '</Relationships>',
        `<Relationship Id="rId${maxRid + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/numbering" Target="numbering.xml"/></Relationships>`,
      )
      zip.file('word/_rels/document.xml.rels', rels)
    }
    const typesEntry = zip.file('[Content_Types].xml')
    if (typesEntry) {
      let types = await typesEntry.async('string')
      if (!types.includes('/word/numbering.xml')) {
        const override =
          '<Override PartName="/word/numbering.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.numbering+xml"/>'
        types = types.includes('</Types>')
          ? types.replace('</Types>', `${override}</Types>`)
          : `${types}${override}`
        zip.file('[Content_Types].xml', types)
      }
    }
    return await zip.generateAsync({ type: 'uint8array', compression: 'DEFLATE' })
  } catch {
    return null
  }
}

/** 把段落级 spacing / ind 覆盖进 pPr；模板里其它既有属性保留。 */
function applyParagraphLayout(pPr: string, paragraph: DocxEditorParagraph): string {
  let next = pPr
  if (paragraph.pageBreakBefore) {
    if (!/<w:pageBreakBefore\b/.test(next)) {
      next = next
        ? next.replace(/^<w:pPr(?:\s[^>]*)?>/, '$&<w:pageBreakBefore/>')
        : '<w:pPr><w:pageBreakBefore/></w:pPr>'
    }
  } else {
    next = next.replace(/<w:pageBreakBefore\b[^>]*\/>/g, '')
  }
  const currentSpacing = /<w:spacing\b([^>]*)\/>/.exec(next)?.[1] ?? ''
  const spacing = parseWordAttrs(currentSpacing)
  let spacingChanged = false
  if (paragraph.lineHeight !== undefined) {
    spacing.line = String(Math.round(paragraph.lineHeight * 240))
    spacing.lineRule = 'auto'
    spacingChanged = true
  }
  if (paragraph.spaceBefore !== undefined) {
    spacing.before = String(Math.round(paragraph.spaceBefore * 20))
    spacingChanged = true
  }
  if (paragraph.spaceAfter !== undefined) {
    spacing.after = String(Math.round(paragraph.spaceAfter * 20))
    spacingChanged = true
  }
  if (spacingChanged) {
    const xml = `<w:spacing${serializeWordAttrs(spacing)}/>`
    if (/<w:spacing\b[^>]*\/>/.test(next)) next = next.replace(/<w:spacing\b[^>]*\/>/, xml)
    else if (next) next = next.replace(/<\/w:pPr>$/, `${xml}</w:pPr>`)
    else next = `<w:pPr>${xml}</w:pPr>`
  }

  const needsIndent = !!paragraph.quote || paragraph.firstLineIndent !== undefined
  if (needsIndent) {
    const currentInd = /<w:ind\b([^>]*)\/>/.exec(next)?.[1] ?? ''
    const ind = parseWordAttrs(currentInd)
    const level = Math.max(0, Math.min(8, paragraph.listLevel ?? 0))
    if (paragraph.quote) ind.left = String(720 + level * 360)
    if (paragraph.firstLineIndent !== undefined) {
      const chars = Math.max(0, paragraph.firstLineIndent)
      if (chars === 0) {
        delete ind.firstLine
        delete ind.firstLineChars
      } else {
        ind.firstLineChars = String(Math.round(chars * 100))
        ind.firstLine = String(Math.round(chars * 210))
      }
    }
    const xml = `<w:ind${serializeWordAttrs(ind)}/>`
    if (/<w:ind\b[^>]*\/>/.test(next)) next = next.replace(/<w:ind\b[^>]*\/>/, xml)
    else if (next) next = next.replace(/<\/w:pPr>$/, `${xml}</w:pPr>`)
    else next = `<w:pPr>${xml}</w:pPr>`
  }
  return next
}

function buildRichParagraphXml(
  templateXml: string,
  paragraph: DocxEditorParagraph,
  numberingPlan: DocxNumberingPlan,
  hyperlinkPlan: DocxHyperlinkPlan,
): string | null {
  if (paragraph.runs.length === 0) return setParagraphText(templateXml, paragraph.text)
  if (templateXml.trimStart().startsWith('<w:p/>') || !/^<w:p(?:\s+[^>]*)?>/.test(templateXml)) {
    return setParagraphText(`<w:p>${templateXml.replace(/^<w:p\s*\/>/, '')}</w:p>`, paragraph.text)
  }

  const maskedTemplate = maskDocxTextboxes(templateXml)
  let pPr = /<w:pPr>[\s\S]*?<\/w:pPr>/.exec(maskedTemplate)?.[0] ?? ''
  if (paragraph.align) {
    const jcValue =
      paragraph.align === 'justify' ? 'both' : paragraph.align === 'left' ? 'left' : paragraph.align
    if (pPr) {
      pPr = `${removeWordTag(pPr, 'jc')}<w:jc w:val="${jcValue}"/></w:pPr>`
    } else {
      pPr = `<w:pPr><w:jc w:val="${jcValue}"/></w:pPr>`
    }
  }
  pPr = applyParagraphLayout(pPr, paragraph)
  pPr = applyListNumbering(pPr, paragraph, numberingPlan)

  const firstRun = /<w:r(?:\s+[^>]*)?>[\s\S]*?<\/w:r>/.exec(maskedTemplate)?.[0] ?? ''
  let baseRPr = /<w:rPr>([\s\S]*?)<\/w:rPr>/.exec(firstRun)?.[1] ?? ''
  // 原首 run 的字体/字号/颜色/高亮不能泄漏到本次编辑后的每个 run：
  // 提取种子时这些格式已逐 run 写进 HTML，这里按 run 显式重放。
  for (const tag of ['rFonts', 'sz', 'szCs', 'color', 'shd']) {
    baseRPr = removeWordTag(baseRPr, tag)
  }
  const headingSize = paragraph.heading
    ? paragraph.heading === 1
      ? 32
      : paragraph.heading === 2
        ? 28
        : 24
    : 0

  const buildRunXml = (run: DocxEditorRun): string => {
    let rPr = baseRPr
    rPr = applyMark(rPr, 'b', paragraph.heading !== undefined || !!run.bold)
    rPr = applyMark(rPr, 'i', !!run.italic)
    rPr = applyMark(rPr, 'u', !!run.underline, ' w:val="single"')
    rPr = applyMark(rPr, 'strike', !!run.strike)
    rPr = removeWordTag(rPr, 'vertAlign')
    if (run.superscript) rPr += '<w:vertAlign w:val="superscript"/>'
    else if (run.subscript) rPr += '<w:vertAlign w:val="subscript"/>'
    if (run.fontFamily) {
      rPr = removeWordTag(rPr, 'rFonts')
      const family = escapeXmlAttr(run.fontFamily)
      rPr = `<w:rFonts w:ascii="${family}" w:hAnsi="${family}" w:eastAsia="${family}" w:cs="${family}"/>${rPr}`
    }
    if (run.color) {
      rPr = removeWordTag(rPr, 'color')
      rPr += `<w:color w:val="${run.color}"/>`
    }
    const sizeHalfPoints =
      run.fontSize !== undefined
        ? Math.max(12, Math.min(192, Math.round(run.fontSize * 2)))
        : headingSize
    if (sizeHalfPoints > 0) {
      rPr = removeWordTag(rPr, 'sz')
      rPr = removeWordTag(rPr, 'szCs')
      rPr += `<w:sz w:val="${sizeHalfPoints}"/><w:szCs w:val="${sizeHalfPoints}"/>`
    }
    if (run.highlight) {
      rPr = removeWordTag(rPr, 'shd')
      rPr += `<w:shd w:val="clear" w:color="auto" w:fill="${run.highlight}"/>`
    }
    const rPrXml = rPr ? `<w:rPr>${rPr}</w:rPr>` : ''
    const pieces = run.text.split('\n').map((piece) => escapeHtml(piece))
    const textXml = pieces
      .map(
        (piece, index) => `${index > 0 ? '<w:br/>' : ''}<w:t xml:space="preserve">${piece}</w:t>`,
      )
      .join('')
    return `<w:r>${rPrXml}${textXml}</w:r>`
  }

  const runParts: string[] = []
  let runIndex = 0
  while (runIndex < paragraph.runs.length) {
    const run = paragraph.runs[runIndex]!
    const rid = hyperlinkRidFor(hyperlinkPlan, run.hyperlink)
    if (!rid) {
      runParts.push(buildRunXml(run))
      runIndex += 1
      continue
    }
    const url = normalizeDocxHyperlink(run.hyperlink)
    let linked = ''
    while (runIndex < paragraph.runs.length) {
      const current = paragraph.runs[runIndex]!
      if (normalizeDocxHyperlink(current.hyperlink) !== url) break
      linked += buildRunXml(current)
      runIndex += 1
    }
    runParts.push(`<w:hyperlink r:id="${rid}" w:history="1">${linked}</w:hyperlink>`)
  }
  const runXml = runParts.join('')

  const open = /^<w:p(?:\s+[^>]*)?>/.exec(templateXml)?.[0] ?? '<w:p>'
  return `${open}${pPr}${runXml}${preservedRichNonTextXml(templateXml)}</w:p>`
}

/** 保留原段落里不属于正文文字的图形、VML 与文本框 run，避免富文本写回丢失。 */
function preservedRichNonTextXml(templateXml: string): string {
  const pieces: string[] = []
  for (const drawing of templateXml.match(new RegExp(DOCX_DRAWING_RE_SOURCE, 'g')) ?? []) {
    pieces.push(`<w:r>${drawing}</w:r>`)
  }
  for (const pict of templateXml.match(/<w:pict(?:\s[^>]*)?>[\s\S]*?<\/w:pict>/g) ?? []) {
    pieces.push(`<w:r>${pict}</w:r>`)
  }
  for (const run of templateXml.match(
    /<w:r(?:\s[^>]*)?>\s*<w:txbxContent(?:\s[^>]*)?>[\s\S]*?<\/w:txbxContent>\s*<\/w:r>/g,
  ) ?? []) {
    pieces.push(run)
  }
  return pieces.join('')
}

/** 用编辑器里的富文本段落写回原 docx（保留原段落样式与结构，只改被编辑的段落）。 */
export async function patchDocxRichParagraphs(
  data: Uint8Array,
  originalText: string,
  paragraphs: readonly DocxEditorParagraph[],
  imagePatch?: DocxImagePatch,
  tablePatch?: DocxTablePatch,
  pageLayoutPatch?: DocxPageLayoutPatch,
  trackChanges?: { readonly author?: string; readonly date?: string },
): Promise<DocxPatchResult> {
  let working = data
  let changedImages = 0
  let changedTables = 0
  let changedPageLayout = false
  if (imagePatch) {
    const imageResult = await patchDocxImages(data, imagePatch)
    if (!imageResult.bytes) return imageResult
    working = imageResult.bytes
    changedImages = imageResult.changedImages ?? 0
  }
  const tableCount = tablePatch?.tables?.length ?? 0
  const hasTableWork = tableCount > 0 || Boolean(tablePatch?.appendTable)
  const applyTables = async (bytes: Uint8Array): Promise<DocxPatchResult | null> => {
    if (!tablePatch || !hasTableWork) return { bytes }
    const tableResult = await patchDocxTables(bytes, tablePatch)
    if (!tableResult.bytes) return tableResult
    changedTables = tableResult.changedTables ?? 0
    return { bytes: tableResult.bytes }
  }
  const applyPageLayout = async (bytes: Uint8Array): Promise<DocxPatchResult | null> => {
    if (!pageLayoutPatch) return { bytes }
    const layoutResult = await patchDocxPageLayout(bytes, pageLayoutPatch)
    if (layoutResult.bytes) changedPageLayout = layoutResult.changedPageLayout ?? true
    else if (layoutResult.reason) return layoutResult
    return { bytes: layoutResult.bytes ?? bytes }
  }
  const applyAuxiliaryChanges = async (bytes: Uint8Array): Promise<DocxPatchResult> => {
    const tableResult = await applyTables(bytes)
    if (!tableResult?.bytes) return tableResult ?? { bytes: null, reason: 'table-invalid' }
    const layoutResult = await applyPageLayout(tableResult.bytes)
    if (!layoutResult?.bytes) return layoutResult ?? { bytes: null, reason: 'xml-failed' }
    return { bytes: layoutResult.bytes }
  }
  const nonEmpty = paragraphs.filter((paragraph) => paragraph.text.trim().length > 0)
  if (nonEmptyLines(originalText).length === 0) {
    if (changedImages > 0 || tableCount > 0 || pageLayoutPatch) {
      const auxiliary = await applyAuxiliaryChanges(working)
      if (!auxiliary.bytes) return auxiliary
      if (changedImages > 0 || changedTables > 0 || changedPageLayout) {
        return {
          bytes: auxiliary.bytes,
          changedImages,
          changedTables,
          changedPageLayout,
          replacedParagraphs: 0,
          insertedParagraphs: 0,
          deletedParagraphs: 0,
        }
      }
    }
    return { bytes: null, reason: 'empty-document' }
  }
  const seed = await extractDocxEditorSeed(data)
  const baseline = seed.reason
    ? []
    : parseEditorHtmlToParagraphs(seed.html).filter((p) => p.text.trim().length > 0)
  let existingNumberingXml: string | undefined
  let existingRelsXml: string | undefined
  try {
    const workingLoaded = await loadDocumentXml(working)
    if (!('reason' in workingLoaded)) {
      existingNumberingXml = await workingLoaded.zip.file('word/numbering.xml')?.async('string')
      existingRelsXml = await workingLoaded.zip
        .file('word/_rels/document.xml.rels')
        ?.async('string')
    }
  } catch {
    existingNumberingXml = undefined
    existingRelsXml = undefined
  }
  const numberingPlan = docxNumberingPlanOf(parseDocxNumberingInfo(existingNumberingXml))
  const hyperlinkPlan = docxHyperlinkPlanOf(existingRelsXml)
  const result = await patchDocxParagraphItems(
    working,
    originalText,
    nonEmpty,
    (templateXml, item) => buildRichParagraphXml(templateXml, item, numberingPlan, hyperlinkPlan),
    {
      rebuildEqual: (oldIndex, item) => {
        const before = baseline[oldIndex]
        if (!before) return false
        return JSON.stringify(before) !== JSON.stringify(item)
      },
      trackChanges: trackChanges
        ? {
            author: trackChanges.author?.trim() || 'IHUI 用户',
            date: trackChanges.date?.trim() || new Date().toISOString(),
          }
        : undefined,
    },
  )
  if (!result.bytes) return result
  let paragraphBytes = result.bytes
  const withHyperlinks = await ensureDocxHyperlinkRelationships(paragraphBytes, hyperlinkPlan)
  if (!withHyperlinks) return { bytes: null, reason: 'zip-failed' }
  paragraphBytes = withHyperlinks
  if (
    nonEmpty.some((paragraph) => paragraph.list) &&
    (result.replacedParagraphs ?? 0) + (result.insertedParagraphs ?? 0) > 0
  ) {
    const withNumbering = await ensureDocxNumberingPart(paragraphBytes, numberingPlan)
    if (!withNumbering) return { bytes: null, reason: 'zip-failed' }
    paragraphBytes = withNumbering
  }
  const auxiliary = await applyAuxiliaryChanges(paragraphBytes)
  if (!auxiliary.bytes) return auxiliary
  return {
    ...result,
    bytes: auxiliary.bytes,
    changedImages,
    changedTables,
    changedPageLayout,
  }
}

export interface DocxRichTextRunInfo {
  readonly paragraphIndex: number
  readonly runIndex: number
  readonly text: string
  readonly bold?: boolean
  readonly italic?: boolean
  readonly underline?: boolean
  readonly strike?: boolean
  readonly superscript?: boolean
  readonly subscript?: boolean
  readonly fontSize?: number
  readonly fontFamily?: string
  readonly color?: string
  readonly highlight?: string
}

export interface DocxRichTextParagraphInfo {
  readonly paragraphIndex: number
  readonly runs: readonly DocxRichTextRunInfo[]
}

export interface DocxRichTextSeed {
  readonly paragraphs: readonly DocxRichTextParagraphInfo[]
  /** 与 extractDocxEditorSeed 同口径的正文段落下标（不含表格单元格段落）。 */
  readonly bodyParagraphIndexes: readonly number[]
  readonly reason?: DocxPatchReason
}

export interface DocxRichTextRunEdit {
  readonly paragraphIndex: number
  readonly runIndex: number
  readonly bold?: boolean | null
  readonly italic?: boolean | null
  readonly underline?: boolean | null
  readonly strike?: boolean | null
  readonly superscript?: boolean | null
  readonly subscript?: boolean | null
  readonly fontSize?: number | null
  readonly fontFamily?: string | null
  readonly color?: string | null
  readonly highlight?: string | null
}

export type DocxRichTextPatchReason =
  DocxPatchReason | 'paragraph-missing' | 'run-missing' | 'invalid-style'

export interface DocxRichTextPatchResult {
  readonly bytes: Uint8Array | null
  readonly reason?: DocxRichTextPatchReason
  readonly changedRuns?: number
}

function docxTextRunInfoOf(
  paragraphIndex: number,
  runXml: string,
): Omit<DocxRichTextRunInfo, 'runIndex'> {
  const rPr = /<w:rPr>([\s\S]*?)<\/w:rPr>/.exec(runXml)?.[1] ?? ''
  const fontRaw = /w:eastAsia="([^"]*)"/.exec(rPr)?.[1] ?? /w:ascii="([^"]*)"/.exec(rPr)?.[1] ?? ''
  const fontSizeRaw = /<w:sz\b[^>]*w:val="([0-9.]+)"/.exec(rPr)?.[1]
  const fontSize = fontSizeRaw ? Number(fontSizeRaw) / 2 : undefined
  const color = normalizeColor(/<w:color\b[^>]*w:val="([^"]*)"/.exec(rPr)?.[1])
  const highlight = normalizeColor(/<w:shd\b[^>]*w:fill="([^"]*)"/.exec(rPr)?.[1])
  const vertAlign = /<w:vertAlign\b[^>]*w:val="([^"]*)"/.exec(rPr)?.[1]
  return {
    paragraphIndex,
    text: runText(runXml),
    ...(tagPresent(rPr, 'b') ? { bold: true } : {}),
    ...(tagPresent(rPr, 'i') ? { italic: true } : {}),
    ...(tagPresent(rPr, 'u') ? { underline: true } : {}),
    ...(tagPresent(rPr, 'strike') ? { strike: true } : {}),
    ...(vertAlign === 'superscript' ? { superscript: true } : {}),
    ...(vertAlign === 'subscript' ? { subscript: true } : {}),
    ...(fontSize && Number.isFinite(fontSize) ? { fontSize } : {}),
    ...(fontRaw ? { fontFamily: decodeHtmlEntities(fontRaw) } : {}),
    ...(color ? { color } : {}),
    ...(highlight ? { highlight } : {}),
  }
}

function docxTextRunsOf(paragraphXml: string): string[] {
  const masked = maskDocxTextboxes(paragraphXml)
  const runs: string[] = []
  for (const match of masked.matchAll(/<w:r(?:\s+[^>]*)?>[\s\S]*?<\/w:r>/g)) {
    const original = paragraphXml.slice(match.index ?? 0, (match.index ?? 0) + match[0].length)
    if (!runText(match[0]).length) continue
    runs.push(original)
  }
  return runs
}

/** 读取正文各段落的文字 run 级格式（段落下标与 extractDocxEditorSeed.paragraphs 对齐）。 */
export async function extractDocxRichTextSeed(data: Uint8Array): Promise<DocxRichTextSeed> {
  const loaded = await loadDocumentXml(data)
  if ('reason' in loaded) return { paragraphs: [], bodyParagraphIndexes: [], reason: loaded.reason }
  const nodes = parseParagraphs(loaded.xml).filter((node) => node.text.trim().length > 0)
  if (nodes.length === 0) {
    return { paragraphs: [], bodyParagraphIndexes: [] }
  }
  const tableRegions = documentTableRegions(loaded.xml)
  const bodyParagraphIndexes = nodes
    .map((_, index) => index)
    .filter((index) => {
      const node = nodes[index]!
      return !tableRegions.some((region) => node.start >= region.start && node.start < region.end)
    })
  const paragraphs: DocxRichTextParagraphInfo[] = []
  for (let paragraphIndex = 0; paragraphIndex < nodes.length; paragraphIndex += 1) {
    const runs = docxTextRunsOf(nodes[paragraphIndex]!.xml).map((runXml, runIndex) => ({
      ...docxTextRunInfoOf(paragraphIndex, runXml),
      runIndex,
    }))
    paragraphs.push({ paragraphIndex, runs })
  }
  return { paragraphs, bodyParagraphIndexes }
}

function rewriteDocxRunStyle(runXml: string, edit: DocxRichTextRunEdit): string {
  const rPrMatch = /<w:rPr>([\s\S]*?)<\/w:rPr>/.exec(runXml)
  let rPr = rPrMatch?.[1] ?? ''
  const toggle = (name: string, value: boolean | null | undefined, extra = ''): void => {
    if (value === undefined) return
    if (value === null || value === false) rPr = removeWordTag(rPr, name)
    else rPr = applyMark(rPr, name, true, extra)
  }
  toggle('b', edit.bold)
  toggle('i', edit.italic)
  toggle('u', edit.underline, ' w:val="single"')
  toggle('strike', edit.strike)
  if (edit.superscript !== undefined || edit.subscript !== undefined) {
    rPr = removeWordTag(rPr, 'vertAlign')
    if (edit.superscript) rPr += '<w:vertAlign w:val="superscript"/>'
    else if (edit.subscript) rPr += '<w:vertAlign w:val="subscript"/>'
  }
  if (edit.fontSize !== undefined) {
    rPr = removeWordTag(rPr, 'sz')
    rPr = removeWordTag(rPr, 'szCs')
    if (edit.fontSize !== null) {
      const half = Math.round(edit.fontSize * 2)
      rPr += `<w:sz w:val="${half}"/><w:szCs w:val="${half}"/>`
    }
  }
  if (edit.fontFamily !== undefined) {
    rPr = removeWordTag(rPr, 'rFonts')
    if (edit.fontFamily) {
      const family = escapeXmlAttr(edit.fontFamily.trim())
      rPr = `<w:rFonts w:ascii="${family}" w:hAnsi="${family}" w:eastAsia="${family}" w:cs="${family}"/>${rPr}`
    }
  }
  if (edit.color !== undefined) {
    rPr = removeWordTag(rPr, 'color')
    if (edit.color) rPr += `<w:color w:val="${edit.color}"/>`
  }
  if (edit.highlight !== undefined) {
    rPr = removeWordTag(rPr, 'shd')
    if (edit.highlight) {
      rPr += `<w:shd w:val="clear" w:color="auto" w:fill="${edit.highlight}"/>`
    }
  }
  const nextRPr = rPr ? `<w:rPr>${rPr}</w:rPr>` : ''
  if (rPrMatch) return runXml.replace(rPrMatch[0], nextRPr)
  const open = /^<w:r(?:\s+[^>]*)?>/.exec(runXml)?.[0]
  if (!open) return runXml
  return `${open}${nextRPr}${runXml.slice(open.length)}`
}

/** 只改写指定段落内某个文字 run 的字符格式，不影响同段其他 run。 */
export async function patchDocxRichTextRuns(
  data: Uint8Array,
  edits: readonly DocxRichTextRunEdit[],
): Promise<DocxRichTextPatchResult> {
  if (edits.length === 0) return { bytes: data, changedRuns: 0 }
  const normalizedEdits: DocxRichTextRunEdit[] = []
  for (const edit of edits) {
    if (edit.fontSize !== undefined && edit.fontSize !== null) {
      if (!Number.isFinite(edit.fontSize) || edit.fontSize < 1 || edit.fontSize > 400) {
        return { bytes: null, reason: 'invalid-style' }
      }
    }
    if (edit.fontFamily !== undefined && edit.fontFamily !== null) {
      if (!edit.fontFamily.trim() || edit.fontFamily.length > 80 || /["<>]/.test(edit.fontFamily)) {
        return { bytes: null, reason: 'invalid-style' }
      }
    }
    let color = edit.color
    if (color !== undefined && color !== null) {
      color = normalizeColor(color)
      if (!color) return { bytes: null, reason: 'invalid-style' }
    }
    let highlight = edit.highlight
    if (highlight !== undefined && highlight !== null) {
      highlight = normalizeColor(highlight)
      if (!highlight) return { bytes: null, reason: 'invalid-style' }
    }
    normalizedEdits.push({
      ...edit,
      ...(color !== undefined ? { color } : {}),
      ...(highlight !== undefined ? { highlight } : {}),
    })
  }
  const loaded = await loadDocumentXml(data)
  if ('reason' in loaded) return { bytes: null, reason: loaded.reason }
  try {
    let xml = loaded.xml
    let changedRuns = 0
    for (let editIndex = 0; editIndex < normalizedEdits.length; editIndex += 1) {
      const edit = normalizedEdits[editIndex]!
      const nodes = parseParagraphs(xml).filter((node) => node.text.trim().length > 0)
      const node = nodes[edit.paragraphIndex]
      if (!node) return { bytes: null, reason: 'paragraph-missing' }
      const masked = maskDocxTextboxes(node.xml)
      const runMatches = Array.from(masked.matchAll(/<w:r(?:\s+[^>]*)?>[\s\S]*?<\/w:r>/g)).filter(
        (match) => runText(match[0]).length > 0,
      )
      const target = runMatches[edit.runIndex]
      if (!target || target.index === undefined) return { bytes: null, reason: 'run-missing' }
      const start = target.index
      const end = start + target[0].length
      const originalRun = node.xml.slice(start, end)
      const nextRun = rewriteDocxRunStyle(originalRun, edit)
      if (nextRun === originalRun) continue
      const nextParagraph = node.xml.slice(0, start) + nextRun + node.xml.slice(end)
      xml = xml.slice(0, node.start) + nextParagraph + xml.slice(node.end)
      changedRuns += 1
    }
    loaded.zip.file('word/document.xml', xml)
    const bytes = await loaded.zip.generateAsync({ type: 'uint8array', compression: 'DEFLATE' })
    return { bytes, changedRuns }
  } catch {
    return { bytes: null, reason: 'zip-failed' }
  }
}

/** 该段落是否属于某个 hunk 的删除区间。 */
function isDeletedIndex(diff: ReturnType<typeof computeHunkDiff>, index: number): boolean {
  return diff.hunks.some((hunk) => index >= hunk.oldStart && index < hunk.oldEnd)
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
