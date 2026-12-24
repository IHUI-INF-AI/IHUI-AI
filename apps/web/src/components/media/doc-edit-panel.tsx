// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { ImagePlus, Loader2, RotateCcw, Save, Settings2, Table2, Trash2, X } from 'lucide-react'
import { Button } from '@ihui/ui-react'
import { toast } from '@/components/common'
import { RichTextEditor, type RichTextEditorHandle } from '@/components/editor/RichTextEditor'
import { downloadBlob } from '@/lib/download'
import { readImageFileAsDataUrl } from '@/lib/office-image'
import {
  defaultDocxImageSize,
  extractDocxEditorSeed,
  parseEditorHtmlToParagraphs,
  patchDocxRichParagraphs,
  type DocxEditableTable,
  type DocxImagePatch,
  type DocxImageSizeEdit,
  type DocxNewImage,
  type DocxPageLayout,
  type DocxPageLayoutPatch,
  type DocxPatchReason,
  type DocxTableCellAlign,
  type DocxTableCellStyle,
  type DocxTablePatch,
} from '@/lib/docx-revision'

const DOCX_MIME = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'

const DEFAULT_PAGE_LAYOUT: DocxPageLayout = {
  paper: 'A4',
  orientation: 'portrait',
  margin: 'custom',
  header: '',
  footer: '',
}

const TABLE_SHADE_OPTIONS = [
  { value: '', label: '无底纹' },
  { value: 'E8EEF7', label: '浅蓝' },
  { value: 'DCFCE7', label: '浅绿' },
  { value: 'FEF3C7', label: '浅黄' },
  { value: 'FEE2E2', label: '浅红' },
  { value: 'F3F4F6', label: '浅灰' },
] as const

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
}

interface UiDocImage {
  readonly id: string
  readonly sourceIndex?: number
  readonly name: string
  readonly src: string
  readonly patchSrc: string
  readonly widthCm: number
  readonly heightCm: number
  readonly added?: boolean
}

function editedFileName(name: string): string {
  const dot = name.lastIndexOf('.')
  return dot > 0 ? `${name.slice(0, dot)}-编辑稿${name.slice(dot)}` : `${name}-编辑稿.docx`
}

function reasonText(reason: DocxPatchReason | undefined): string {
  switch (reason) {
    case 'textbox-unsupported':
      return '文档包含文本框，暂不支持直接写回，可复制文本后另存。'
    case 'layout-mismatch':
      return '文档段落结构与原文件对不上，暂时无法写回。'
    case 'empty-document':
      return '文档没有可编辑的正文。'
    case 'image-invalid':
      return '图片数据无法识别，请选择 PNG、JPG 或 GIF 图片。'
    case 'image-missing':
      return '文档图片位置与原文件对不上，请重新打开文件后再试。'
    case 'table-invalid':
      return '表格结构无法识别，暂时无法写回。'
    case 'table-missing':
      return '文档表格位置与原文件对不上，请重新打开文件后再试。'
    case 'not-docx':
    case 'no-document':
    case 'zip-failed':
    case 'xml-failed':
      return '读取 Word 文件失败。'
    default:
      return '保存失败，请稍后重试。'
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

function cloneTableCellStyle(
  style: DocxTableCellStyle | null | undefined,
): DocxTableCellStyle | null {
  if (!style) return null
  const next: { align?: DocxTableCellAlign; bold?: boolean; shade?: string | null } = {}
  if (style.align !== undefined) next.align = style.align
  if (style.bold !== undefined) next.bold = style.bold
  if (style.shade !== undefined) next.shade = style.shade
  return Object.keys(next).length > 0 ? next : null
}

function normalizeTableCellStyle(style: {
  align?: DocxTableCellAlign
  bold?: boolean
  shade?: string | null
}): DocxTableCellStyle | null {
  const next: { align?: DocxTableCellAlign; bold?: boolean; shade?: string | null } = {}
  if (style.align !== undefined) next.align = style.align
  if (style.bold !== undefined) next.bold = style.bold
  if (style.shade !== undefined) next.shade = style.shade
  return Object.keys(next).length > 0 ? next : null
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
    (left?.shade ?? undefined) === (right?.shade ?? undefined)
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
  }
}

function sameTableOrigins(
  left: readonly (number | null)[],
  right: readonly (number | null)[],
): boolean {
  return left.length === right.length && left.every((origin, index) => origin === right[index])
}

/**
 * 统一办公系统的文档编辑面板：
 * 复用现成富文本工具栏（加粗/标题/列表/对齐/撤销重做等）+ 既有 docx 段落写回引擎，
 * 并支持正文图片插入、替换、删除与尺寸调整；保存后导出 Word 编辑稿。
 */
export function DocEditPanel({ file, name, onClose, onSaved }: DocEditPanelProps) {
  const editorRef = React.useRef<RichTextEditorHandle | null>(null)
  const [html, setHtml] = React.useState('')
  const [originalBytes, setOriginalBytes] = React.useState<Uint8Array | null>(null)
  const [originalText, setOriginalText] = React.useState('')
  const [images, setImages] = React.useState<UiDocImage[]>([])
  const [tables, setTables] = React.useState<readonly DocxEditableTable[]>([])
  const [originalPageLayout, setOriginalPageLayout] =
    React.useState<DocxPageLayout>(DEFAULT_PAGE_LAYOUT)
  const [pageLayout, setPageLayout] = React.useState<DocxPageLayout>(DEFAULT_PAGE_LAYOUT)
  const [tableDrafts, setTableDrafts] = React.useState<Record<number, UiTableDraft>>({})
  const [activeTableCell, setActiveTableCell] = React.useState<{
    tableIndex: number
    rowIndex: number
    colIndex: number
  } | null>(null)
  const [originalImageSources, setOriginalImageSources] = React.useState<number[]>([])
  const [imageDrafts, setImageDrafts] = React.useState<Record<string, string>>({})
  const [imageSizeDrafts, setImageSizeDrafts] = React.useState<
    Record<string, { widthCm: number; heightCm: number }>
  >({})
  const [loading, setLoading] = React.useState(true)
  const [loadError, setLoadError] = React.useState('')
  const [saving, setSaving] = React.useState(false)
  const nextImageKey = React.useRef(0)
  const imageInputRef = React.useRef<HTMLInputElement>(null)
  const imageInputTarget = React.useRef<string | null>(null)

  React.useEffect(() => {
    let cancelled = false
    setLoading(true)
    setLoadError('')
    setHtml('')
    setOriginalBytes(null)
    setOriginalText('')
    setImages([])
    setTables([])
    setOriginalPageLayout(DEFAULT_PAGE_LAYOUT)
    setPageLayout(DEFAULT_PAGE_LAYOUT)
    setTableDrafts({})
    setActiveTableCell(null)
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
          setLoadError(reasonText(seed.reason))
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
          })),
        )
        setOriginalImageSources(seed.images.map((image) => image.sourceIndex))
        setTables(seed.tables)
        setOriginalPageLayout(seed.pageLayout)
        setPageLayout(seed.pageLayout)
      })
      .catch(() => {
        if (!cancelled) setLoadError('读取 Word 文件失败。')
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [file])

  const imageSrcOf = (image: UiDocImage): string => imageDrafts[image.id] ?? image.src
  const imageSizeOf = (image: UiDocImage): { widthCm: number; heightCm: number } =>
    imageSizeDrafts[image.id] ?? { widthCm: image.widthCm, heightCm: image.heightCm }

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
      const base = prev[image.id] ?? { widthCm: image.widthCm, heightCm: image.heightCm }
      return { ...prev, [image.id]: { ...base, [field]: clamped } }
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
      toast.error('请选择 PNG、JPG 或 GIF 图片。')
      return
    }
    if (targetId === '__add__') {
      const size = defaultDocxImageSize(dataUrl)
      const usedNames = new Set(images.map((image) => image.name))
      let ordinal = 1
      while (usedNames.has(`图片 ${ordinal}`)) ordinal += 1
      const id = `new:${nextImageKey.current++}`
      setImages((prev) => [
        ...prev,
        {
          id,
          name: `图片 ${ordinal}`,
          src: dataUrl,
          patchSrc: dataUrl,
          widthCm: size.widthCm,
          heightCm: size.heightCm,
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
      if (size && (size.widthCm !== image.widthCm || size.heightCm !== image.heightCm)) count += 1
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
          }
        : initialTableDraft(table)
      return { ...prev, [table.sourceIndex]: updater(base) }
    })
  }

  const tableRowsOf = (table: DocxEditableTable): string[][] => tableDraftOf(table).rows

  const tableCellStylesOf = (table: DocxEditableTable): (DocxTableCellStyle | null)[][] =>
    tableDraftOf(table).cellStyles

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
      return { ...draft, rows, rowOrigins, cellStyles }
    })
  }

  const addTableRow = (table: DocxEditableTable) => {
    clearActiveCellOfTable(table)
    updateTableDraft(table, (draft) => {
      if (draft.rows.length >= 200) return draft
      const colCount = draft.rows[0]?.length ?? 0
      const lastStyles = draft.cellStyles[draft.cellStyles.length - 1]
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
      return { ...draft, rows, colOrigins, cellStyles }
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
    } = {}
    if (pageLayout.paper !== originalPageLayout.paper && pageLayout.paper !== 'custom') {
      patch.paper = pageLayout.paper
    }
    if (pageLayout.orientation !== originalPageLayout.orientation) {
      patch.orientation = pageLayout.orientation
    }
    if (pageLayout.margin !== originalPageLayout.margin && pageLayout.margin !== 'custom') {
      patch.margin = pageLayout.margin
    }
    if (pageLayout.header.trim() !== originalPageLayout.header.trim()) {
      patch.header = pageLayout.header
    }
    if (pageLayout.footer.trim() !== originalPageLayout.footer.trim()) {
      patch.footer = pageLayout.footer
    }
    return Object.keys(patch).length > 0 ? patch : undefined
  }, [originalPageLayout, pageLayout])

  const save = async () => {
    if (!originalBytes || saving) return
    setSaving(true)
    try {
      const currentHtml = editorRef.current?.getHTML() ?? html
      const paragraphs = parseEditorHtmlToParagraphs(currentHtml)
      if (
        paragraphs.length === 0 &&
        imageChanges === 0 &&
        modifiedTables.length === 0 &&
        !pageLayoutPatch
      ) {
        toast.error('文档内容为空，无法保存。')
        return
      }
      const imageEdits: Array<{ sourceIndex: number; dataUrl: string }> = []
      const imageSizeEdits: DocxImageSizeEdit[] = []
      const addedImages: DocxNewImage[] = []
      for (const image of images) {
        const currentSrc = imageSrcOf(image)
        const size = imageSizeOf(image)
        if (image.added) {
          addedImages.push({
            name: image.name,
            dataUrl: currentSrc,
            widthCm: size.widthCm,
            heightCm: size.heightCm,
          })
          continue
        }
        const sourceIndex = image.sourceIndex!
        if (currentSrc !== image.patchSrc) {
          imageEdits.push({ sourceIndex, dataUrl: currentSrc })
        }
        if (size.widthCm !== image.widthCm || size.heightCm !== image.heightCm) {
          imageSizeEdits.push({ sourceIndex, widthCm: size.widthCm, heightCm: size.heightCm })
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
      const tablePatch: DocxTablePatch | undefined =
        modifiedTables.length > 0
          ? {
              tables: modifiedTables.map((table) => {
                const draft = tableDraftOf(table)
                return {
                  tableIndex: table.sourceIndex,
                  rows: draft.rows,
                  rowOrigins: draft.rowOrigins,
                  colOrigins: draft.colOrigins,
                  cellStyles: draft.cellStyles,
                }
              }),
            }
          : undefined
      const result = await patchDocxRichParagraphs(
        originalBytes,
        originalText,
        paragraphs,
        hasImagePatch ? imagePatch : undefined,
        tablePatch,
        pageLayoutPatch,
      )
      if (!result.bytes) {
        toast.error(reasonText(result.reason))
        return
      }
      const copy = new Uint8Array(result.bytes.byteLength)
      copy.set(result.bytes)
      const output = new Blob([copy], { type: DOCX_MIME })
      const outputName = editedFileName(name)
      downloadBlob(output, outputName, { revokeDelayMs: 30_000 })
      toast.success(`已生成编辑稿：${outputName}`)
      onSaved?.(output, outputName)
    } catch {
      toast.error('保存失败，请稍后重试。')
    } finally {
      setSaving(false)
    }
  }

  const stats = React.useMemo(() => countWords(html), [html])

  return (
    <div className="flex min-h-0 flex-1 flex-col bg-shell-panel">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-4 py-2">
        <div className="min-w-0 text-label text-muted-foreground">
          <span className="font-medium text-foreground">编辑文档</span>
          <span className="mx-1.5">·</span>
          <span>
            支持字体、字号、文字颜色、背景高亮、标题、加粗、斜体、下划线、删除线、列表、引用、对齐、行距、段前段后间距、首行缩进、页面设置（纸张、方向、页边距）与页眉页脚、图片插入/替换/删除/尺寸调整、表格单元格编辑与对齐/加粗/底纹设置、任意位置增删行列、撤销重做；保存后导出为
            Word 编辑稿，原文件不被覆盖。
          </span>
          <span className="ml-2 tabular-nums text-foreground" data-testid="doc-edit-word-count">
            字数 {stats.words} · 字符 {stats.chars}
          </span>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          <Button variant="ghost" size="sm" onClick={onClose} className="gap-1.5">
            <X className="h-4 w-4" />
            退出编辑
          </Button>
          <Button
            variant="default"
            size="sm"
            onClick={() => void save()}
            disabled={loading || saving || !!loadError}
            className="gap-1.5"
          >
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
            {saving ? '正在生成…' : '保存为 Word'}
          </Button>
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto p-4">
        {loading ? (
          <div className="empty-state-center">
            <Loader2 className="mr-2 h-5 w-5 animate-spin" />
            正在准备文档编辑…
          </div>
        ) : loadError ? (
          <div className="rounded-md bg-destructive/5 px-3 py-3 text-body text-destructive">
            {loadError}
          </div>
        ) : (
          <div className="mx-auto w-full max-w-4xl">
            <div
              className="mb-4 rounded-lg border border-border bg-background p-3"
              data-testid="doc-edit-page-layout"
            >
              <div className="mb-2 flex flex-wrap items-center gap-2 text-label">
                <Settings2 className="h-4 w-4 shrink-0 text-muted-foreground" />
                <span className="font-medium text-foreground">页面设置与页眉页脚</span>
                {pageLayoutPatch ? (
                  <span className="rounded bg-primary/10 px-1.5 py-0.5 text-size-badge text-foreground">
                    已修改
                  </span>
                ) : null}
              </div>
              <div className="grid gap-3 sm:grid-cols-3">
                <label className="flex flex-col gap-1 text-size-badge text-muted-foreground">
                  纸张
                  <select
                    value={pageLayout.paper}
                    onChange={(event) =>
                      setPageLayout((prev) => ({
                        ...prev,
                        paper: event.target.value as DocxPageLayout['paper'],
                      }))
                    }
                    data-testid="doc-edit-page-paper"
                    className="h-8 rounded border border-border bg-background px-2 text-label text-foreground"
                  >
                    {originalPageLayout.paper === 'custom' ? (
                      <option value="custom">原始纸张（自定义）</option>
                    ) : null}
                    <option value="A4">A4（210 × 297 毫米）</option>
                    <option value="A3">A3（297 × 420 毫米）</option>
                    <option value="Letter">Letter（216 × 279 毫米）</option>
                  </select>
                </label>
                <label className="flex flex-col gap-1 text-size-badge text-muted-foreground">
                  纸张方向
                  <select
                    value={pageLayout.orientation}
                    onChange={(event) =>
                      setPageLayout((prev) => ({
                        ...prev,
                        orientation: event.target.value as DocxPageLayout['orientation'],
                      }))
                    }
                    data-testid="doc-edit-page-orientation"
                    className="h-8 rounded border border-border bg-background px-2 text-label text-foreground"
                  >
                    <option value="portrait">纵向</option>
                    <option value="landscape">横向</option>
                  </select>
                </label>
                <label className="flex flex-col gap-1 text-size-badge text-muted-foreground">
                  页边距
                  <select
                    value={pageLayout.margin}
                    onChange={(event) =>
                      setPageLayout((prev) => ({
                        ...prev,
                        margin: event.target.value as DocxPageLayout['margin'],
                      }))
                    }
                    data-testid="doc-edit-page-margin"
                    className="h-8 rounded border border-border bg-background px-2 text-label text-foreground"
                  >
                    {originalPageLayout.margin === 'custom' ? (
                      <option value="custom">原始边距（自定义）</option>
                    ) : null}
                    <option value="narrow">窄</option>
                    <option value="normal">常规</option>
                    <option value="wide">宽</option>
                  </select>
                </label>
              </div>
              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                <label className="flex flex-col gap-1 text-size-badge text-muted-foreground">
                  页眉内容
                  <input
                    type="text"
                    value={pageLayout.header}
                    onChange={(event) =>
                      setPageLayout((prev) => ({ ...prev, header: event.target.value }))
                    }
                    placeholder="留空则不显示页眉"
                    data-testid="doc-edit-header-text"
                    className="h-8 rounded border border-border bg-background px-2 text-label text-foreground placeholder:text-muted-foreground"
                  />
                </label>
                <label className="flex flex-col gap-1 text-size-badge text-muted-foreground">
                  页脚内容
                  <input
                    type="text"
                    value={pageLayout.footer}
                    onChange={(event) =>
                      setPageLayout((prev) => ({ ...prev, footer: event.target.value }))
                    }
                    placeholder="留空则不显示页脚"
                    data-testid="doc-edit-footer-text"
                    className="h-8 rounded border border-border bg-background px-2 text-label text-foreground placeholder:text-muted-foreground"
                  />
                </label>
              </div>
              <p className="mt-2 text-size-badge text-muted-foreground">
                页眉页脚以纯文字居中显示；修改纸张、方向或边距后保存，预览与下载的 Word 会同步生效。
              </p>
            </div>
            {tables.length > 0 ? (
              <div
                className="mb-4 rounded-lg border border-border bg-background p-3"
                data-testid="doc-edit-tables"
              >
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-label">
                    <Table2 className="h-4 w-4 shrink-0 text-muted-foreground" />
                    <span className="font-medium text-foreground">文档表格</span>
                    <span className="text-size-badge text-muted-foreground">
                      {tables.length} 张
                    </span>
                    {modifiedTables.length > 0 ? (
                      <span
                        className="shrink-0 rounded bg-primary/10 px-1.5 py-0.5 text-size-badge text-foreground"
                        data-testid="doc-edit-table-changes"
                      >
                        已修改 {modifiedTables.length} 张
                      </span>
                    ) : null}
                  </div>
                  <span className="text-size-badge text-muted-foreground">
                    可编辑内容与对齐、加粗、底纹，按行、列位置增删
                  </span>
                </div>
                <div className="space-y-3">
                  {tables.map((table, tableIndex) => {
                    const rows = tableRowsOf(table)
                    const cellStyles = tableCellStylesOf(table)
                    const rowCount = rows.length
                    const colCount = rows[0]?.length ?? 0
                    const modified = modifiedTables.includes(table)
                    const activeHere = activeTableCell?.tableIndex === table.sourceIndex
                    const activeStyle = activeHere
                      ? (cellStyles[activeTableCell.rowIndex]?.[activeTableCell.colIndex] ?? null)
                      : null
                    const activeShade = activeStyle?.shade ?? ''
                    const shadeOptions: readonly { value: string; label: string }[] =
                      activeShade &&
                      !TABLE_SHADE_OPTIONS.some((option) => option.value === activeShade)
                        ? [
                            ...TABLE_SHADE_OPTIONS,
                            { value: activeShade, label: `自定义 ${activeShade}` },
                          ]
                        : TABLE_SHADE_OPTIONS
                    return (
                      <div
                        key={table.sourceIndex}
                        data-testid={`doc-edit-table-${table.sourceIndex}`}
                        className="rounded-lg border border-border bg-background p-3"
                      >
                        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                          <div className="flex min-w-0 items-center gap-2 text-label">
                            <span className="font-medium text-foreground">
                              表格 {tableIndex + 1}
                            </span>
                            <span className="text-size-badge text-muted-foreground">
                              {rowCount} 行 × {colCount} 列
                            </span>
                            {modified ? (
                              <span className="shrink-0 rounded bg-primary/10 px-1.5 py-0.5 text-size-badge text-foreground">
                                已修改
                              </span>
                            ) : null}
                          </div>
                          <div className="flex shrink-0 flex-wrap items-center gap-1">
                            {modified ? (
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => resetTable(table)}
                                data-testid={`doc-edit-table-reset-${table.sourceIndex}`}
                                className="h-7 gap-1"
                              >
                                <RotateCcw className="h-3.5 w-3.5" />
                                恢复表格
                              </Button>
                            ) : null}
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => addTableRow(table)}
                              disabled={rowCount >= 200}
                              data-testid={`doc-edit-table-add-row-${table.sourceIndex}`}
                              className="h-7"
                            >
                              添加末行
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => addTableColumn(table)}
                              disabled={colCount >= 100}
                              data-testid={`doc-edit-table-add-col-${table.sourceIndex}`}
                              className="h-7"
                            >
                              添加末列
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => removeTableRow(table)}
                              disabled={rowCount <= 1}
                              data-testid={`doc-edit-table-delete-row-${table.sourceIndex}`}
                              className="h-7"
                            >
                              删除末行
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => removeTableColumn(table)}
                              disabled={colCount <= 1}
                              data-testid={`doc-edit-table-delete-col-${table.sourceIndex}`}
                              className="h-7"
                            >
                              删除末列
                            </Button>
                          </div>
                        </div>
                        <div
                          className="mb-2 flex flex-wrap items-center gap-2 rounded-md border border-border bg-muted/20 px-2 py-1.5 text-size-badge"
                          data-testid={`doc-edit-table-style-bar-${table.sourceIndex}`}
                        >
                          {activeHere && activeTableCell ? (
                            <>
                              <span className="shrink-0 text-muted-foreground">
                                已选第 {activeTableCell.rowIndex + 1} 行第{' '}
                                {activeTableCell.colIndex + 1} 列
                              </span>
                              <span className="flex items-center gap-0.5">
                                {(['left', 'center', 'right'] as const).map((align) => {
                                  const active = activeStyle?.align === align
                                  return (
                                    <button
                                      key={align}
                                      type="button"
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
                                      className={
                                        active
                                          ? 'rounded bg-primary/10 px-1.5 py-0.5 font-medium text-foreground'
                                          : 'rounded px-1.5 py-0.5 text-muted-foreground hover:bg-muted hover:text-foreground'
                                      }
                                    >
                                      {align === 'left'
                                        ? '左对齐'
                                        : align === 'center'
                                          ? '居中'
                                          : '右对齐'}
                                    </button>
                                  )
                                })}
                              </span>
                              <button
                                type="button"
                                onClick={() =>
                                  toggleTableCellBold(
                                    table,
                                    activeTableCell.rowIndex,
                                    activeTableCell.colIndex,
                                  )
                                }
                                aria-pressed={activeStyle?.bold === true}
                                data-testid={`doc-edit-table-cell-bold-${table.sourceIndex}`}
                                className={
                                  activeStyle?.bold === true
                                    ? 'rounded bg-primary/10 px-1.5 py-0.5 font-semibold text-foreground'
                                    : 'rounded px-1.5 py-0.5 text-muted-foreground hover:bg-muted hover:text-foreground'
                                }
                              >
                                加粗
                              </button>
                              <label className="flex items-center gap-1 text-muted-foreground">
                                底纹
                                <select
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
                                  className="h-6 rounded border border-border bg-background px-1 text-size-badge text-foreground"
                                >
                                  {shadeOptions.map((option) => (
                                    <option key={option.value} value={option.value}>
                                      {option.label}
                                    </option>
                                  ))}
                                </select>
                              </label>
                            </>
                          ) : (
                            <span className="text-muted-foreground">
                              点击单元格后，可设置对齐、加粗与底纹
                            </span>
                          )}
                        </div>
                        <div className="overflow-x-auto">
                          <table className="w-full border-collapse text-label">
                            <thead>
                              <tr>
                                {Array.from({ length: colCount }, (_, colIndex) => (
                                  <th
                                    key={colIndex}
                                    className="border border-border bg-muted/30 p-1 align-middle"
                                  >
                                    <div className="flex items-center justify-center gap-1 whitespace-nowrap">
                                      <button
                                        type="button"
                                        onClick={() => insertTableColumn(table, colIndex, 'left')}
                                        disabled={colCount >= 100}
                                        aria-label={`在第 ${colIndex + 1} 列左侧插入列`}
                                        title={`在第 ${colIndex + 1} 列左侧插入列`}
                                        data-testid={`doc-edit-table-col-left-${table.sourceIndex}-${colIndex}`}
                                        className="rounded px-1 py-0.5 text-size-badge text-muted-foreground hover:bg-muted hover:text-foreground disabled:cursor-not-allowed disabled:opacity-40"
                                      >
                                        左插
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => insertTableColumn(table, colIndex, 'right')}
                                        disabled={colCount >= 100}
                                        aria-label={`在第 ${colIndex + 1} 列右侧插入列`}
                                        title={`在第 ${colIndex + 1} 列右侧插入列`}
                                        data-testid={`doc-edit-table-col-right-${table.sourceIndex}-${colIndex}`}
                                        className="rounded px-1 py-0.5 text-size-badge text-muted-foreground hover:bg-muted hover:text-foreground disabled:cursor-not-allowed disabled:opacity-40"
                                      >
                                        右插
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => removeTableColumnAt(table, colIndex)}
                                        disabled={colCount <= 1}
                                        aria-label={`删除第 ${colIndex + 1} 列`}
                                        title={`删除第 ${colIndex + 1} 列`}
                                        data-testid={`doc-edit-table-col-delete-${table.sourceIndex}-${colIndex}`}
                                        className="rounded px-1 py-0.5 text-size-badge text-muted-foreground hover:bg-muted hover:text-destructive disabled:cursor-not-allowed disabled:opacity-40"
                                      >
                                        删列
                                      </button>
                                    </div>
                                  </th>
                                ))}
                                <th className="w-px border border-border bg-muted/30 p-1 text-size-badge font-normal text-muted-foreground">
                                  行
                                </th>
                              </tr>
                            </thead>
                            <tbody>
                              {rows.map((row, rowIndex) => (
                                <tr key={rowIndex}>
                                  {row.map((cell, colIndex) => {
                                    const cellStyle = cellStyles[rowIndex]?.[colIndex] ?? null
                                    return (
                                      <td
                                        key={colIndex}
                                        className="border border-border p-0 align-top"
                                        style={
                                          cellStyle?.shade
                                            ? { backgroundColor: `#${cellStyle.shade}` }
                                            : undefined
                                        }
                                      >
                                        <textarea
                                          value={cell}
                                          rows={1}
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
                                          aria-label={`表格 ${tableIndex + 1} 第 ${rowIndex + 1} 行第 ${colIndex + 1} 列`}
                                          data-testid={`doc-edit-table-cell-${table.sourceIndex}-${rowIndex}-${colIndex}`}
                                          style={{
                                            textAlign: cellStyle?.align ?? undefined,
                                            fontWeight: cellStyle?.bold ? 700 : undefined,
                                          }}
                                          className="block min-h-8 w-full min-w-[96px] resize-y bg-transparent px-2 py-1 text-label text-foreground outline-none focus:bg-muted/40"
                                        />
                                      </td>
                                    )
                                  })}
                                  <td className="border border-border bg-muted/20 p-1 align-middle">
                                    <div className="flex items-center gap-1 whitespace-nowrap">
                                      <button
                                        type="button"
                                        onClick={() => insertTableRow(table, rowIndex, 'above')}
                                        disabled={rowCount >= 200}
                                        aria-label={`在第 ${rowIndex + 1} 行上方插入行`}
                                        title={`在第 ${rowIndex + 1} 行上方插入行`}
                                        data-testid={`doc-edit-table-row-above-${table.sourceIndex}-${rowIndex}`}
                                        className="rounded px-1 py-0.5 text-size-badge text-muted-foreground hover:bg-muted hover:text-foreground disabled:cursor-not-allowed disabled:opacity-40"
                                      >
                                        上插
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => insertTableRow(table, rowIndex, 'below')}
                                        disabled={rowCount >= 200}
                                        aria-label={`在第 ${rowIndex + 1} 行下方插入行`}
                                        title={`在第 ${rowIndex + 1} 行下方插入行`}
                                        data-testid={`doc-edit-table-row-below-${table.sourceIndex}-${rowIndex}`}
                                        className="rounded px-1 py-0.5 text-size-badge text-muted-foreground hover:bg-muted hover:text-foreground disabled:cursor-not-allowed disabled:opacity-40"
                                      >
                                        下插
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => removeTableRowAt(table, rowIndex)}
                                        disabled={rowCount <= 1}
                                        aria-label={`删除第 ${rowIndex + 1} 行`}
                                        title={`删除第 ${rowIndex + 1} 行`}
                                        data-testid={`doc-edit-table-row-delete-${table.sourceIndex}-${rowIndex}`}
                                        className="rounded px-1 py-0.5 text-size-badge text-muted-foreground hover:bg-muted hover:text-destructive disabled:cursor-not-allowed disabled:opacity-40"
                                      >
                                        删行
                                      </button>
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
              </div>
            ) : null}

            <div
              className="mb-4 rounded-lg border border-border bg-background p-3"
              data-testid="doc-edit-images"
            >
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-label">
                  <span className="font-medium text-foreground">文档图片</span>
                  <span className="text-size-badge text-muted-foreground">{images.length} 张</span>
                  {imageChanges > 0 ? (
                    <span
                      className="shrink-0 rounded bg-primary/10 px-1.5 py-0.5 text-size-badge text-foreground"
                      data-testid="doc-edit-image-changes"
                    >
                      已修改 {imageChanges} 处
                    </span>
                  ) : null}
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={chooseAddImage}
                  data-testid="doc-edit-add-image"
                  className="h-7 gap-1"
                >
                  <ImagePlus className="h-3.5 w-3.5" />
                  插入图片
                </Button>
              </div>
              <input
                ref={imageInputRef}
                type="file"
                accept="image/png,image/jpeg,image/gif"
                onChange={(event) => void handleImageInputChange(event)}
                data-testid="doc-edit-image-input"
                className="hidden"
              />
              {images.length === 0 ? (
                <p className="text-size-badge text-muted-foreground">
                  文档暂无图片，可点击右上角“插入图片”添加。
                </p>
              ) : (
                <div className="max-h-72 space-y-2 overflow-y-auto">
                  {images.map((image) => {
                    const key = imageTestKey(image)
                    const currentSrc = imageSrcOf(image)
                    const size = imageSizeOf(image)
                    const srcModified = !image.added && currentSrc !== image.patchSrc
                    const sizeModified =
                      !image.added &&
                      (size.widthCm !== image.widthCm || size.heightCm !== image.heightCm)
                    const modified = srcModified || sizeModified
                    return (
                      <div
                        key={image.id}
                        data-testid={`doc-edit-image-${key}`}
                        className="rounded-lg border border-border bg-background p-3"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex min-w-0 items-center gap-2 text-label">
                            <img
                              src={currentSrc}
                              alt={image.name}
                              data-testid={`doc-edit-image-preview-${key}`}
                              className="h-12 w-20 shrink-0 rounded border border-border bg-muted object-contain"
                            />
                            <span className="truncate font-medium text-foreground">
                              {image.name}
                            </span>
                            {image.added ? (
                              <span className="shrink-0 rounded bg-primary/10 px-1.5 py-0.5 text-size-badge text-foreground">
                                新增
                              </span>
                            ) : modified ? (
                              <span className="shrink-0 rounded bg-primary/10 px-1.5 py-0.5 text-size-badge text-foreground">
                                已修改
                              </span>
                            ) : null}
                          </div>
                          <div className="flex shrink-0 items-center gap-1">
                            {modified && !image.added ? (
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => resetImage(image)}
                                aria-label={`恢复 ${image.name} 原图`}
                                data-testid={`doc-edit-image-reset-${key}`}
                                className="h-7 gap-1"
                              >
                                <RotateCcw className="h-3.5 w-3.5" />
                                恢复原图
                              </Button>
                            ) : null}
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => chooseReplaceImage(image)}
                              aria-label={`替换 ${image.name}`}
                              data-testid={`doc-edit-image-replace-${key}`}
                              className="h-7 gap-1"
                            >
                              替换图片
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => deleteImage(image)}
                              aria-label={`删除 ${image.name}`}
                              data-testid={`doc-edit-image-delete-${key}`}
                              className="h-7 w-7 p-0 text-muted-foreground hover:text-destructive"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </Button>
                          </div>
                        </div>
                        <div className="mt-2 flex flex-wrap items-center gap-1.5 text-size-badge text-muted-foreground">
                          <span className="shrink-0 font-medium text-foreground">图片尺寸</span>
                          {(
                            [
                              { field: 'widthCm', label: '宽', aria: '宽度' },
                              { field: 'heightCm', label: '高', aria: '高度' },
                            ] as const
                          ).map((item) => (
                            <label
                              key={item.field}
                              title={`${item.aria}（厘米）`}
                              className="inline-flex h-7 cursor-text items-center gap-1 rounded-md border border-border bg-background px-1.5 hover:bg-muted"
                            >
                              <span>{item.label}</span>
                              <input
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
                                aria-label={`${image.name} ${item.aria}`}
                                data-testid={`doc-edit-image-${item.field === 'widthCm' ? 'width' : 'height'}-${key}`}
                                className="h-5 w-12 bg-transparent text-right tabular-nums text-label text-foreground outline-none"
                              />
                              <span>厘米</span>
                            </label>
                          ))}
                        </div>
                      </div>
                    )
                  })}
                </div>
              )}
            </div>

            <RichTextEditor
              ref={editorRef}
              value={html}
              onChange={setHtml}
              placeholder="在此编辑文档正文…"
              ariaLabel="文档正文"
              variant="document"
              docxMode
            />
          </div>
        )}
      </div>
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
