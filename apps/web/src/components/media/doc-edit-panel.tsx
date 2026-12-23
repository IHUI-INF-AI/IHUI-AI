// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { ImagePlus, Loader2, RotateCcw, Save, Table2, Trash2, X } from 'lucide-react'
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
  type DocxPatchReason,
  type DocxTablePatch,
} from '@/lib/docx-revision'

const DOCX_MIME = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'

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
  const [tableDrafts, setTableDrafts] = React.useState<Record<number, string[][]>>({})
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
    setTableDrafts({})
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

  const tableRowsOf = (table: DocxEditableTable): string[][] =>
    tableDrafts[table.sourceIndex]?.map((row) => [...row]) ?? table.rows.map((row) => [...row])

  const updateTableRows = (table: DocxEditableTable, updater: (rows: string[][]) => string[][]) => {
    setTableDrafts((prev) => {
      const base =
        prev[table.sourceIndex]?.map((row) => [...row]) ?? table.rows.map((row) => [...row])
      return { ...prev, [table.sourceIndex]: updater(base) }
    })
  }

  const resetTable = (table: DocxEditableTable) => {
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
    updateTableRows(table, (rows) =>
      rows.map((row, r) =>
        r === rowIndex ? row.map((cell, c) => (c === colIndex ? value : cell)) : row,
      ),
    )
  }

  const addTableRow = (table: DocxEditableTable) => {
    updateTableRows(table, (rows) => [
      ...rows,
      Array.from({ length: rows[0]?.length ?? 0 }, () => ''),
    ])
  }

  const addTableColumn = (table: DocxEditableTable) => {
    updateTableRows(table, (rows) => rows.map((row) => [...row, '']))
  }

  const removeTableRow = (table: DocxEditableTable) => {
    updateTableRows(table, (rows) => (rows.length > 1 ? rows.slice(0, -1) : rows))
  }

  const removeTableColumn = (table: DocxEditableTable) => {
    updateTableRows(table, (rows) =>
      (rows[0]?.length ?? 0) > 1 ? rows.map((row) => row.slice(0, -1)) : rows,
    )
  }

  const modifiedTables = React.useMemo(
    () =>
      tables.filter((table) => {
        const draft = tableDrafts[table.sourceIndex]
        return !!draft && !sameTableRows(draft, table.rows)
      }),
    [tableDrafts, tables],
  )

  const save = async () => {
    if (!originalBytes || saving) return
    setSaving(true)
    try {
      const currentHtml = editorRef.current?.getHTML() ?? html
      const paragraphs = parseEditorHtmlToParagraphs(currentHtml)
      if (paragraphs.length === 0 && imageChanges === 0 && modifiedTables.length === 0) {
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
              tables: modifiedTables.map((table) => ({
                tableIndex: table.sourceIndex,
                rows: tableDrafts[table.sourceIndex] ?? table.rows,
              })),
            }
          : undefined
      const result = await patchDocxRichParagraphs(
        originalBytes,
        originalText,
        paragraphs,
        hasImagePatch ? imagePatch : undefined,
        tablePatch,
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
            支持字体、字号、文字颜色、背景高亮、标题、加粗、斜体、下划线、删除线、列表、引用、对齐、行距、段前段后间距、首行缩进、图片插入/替换/删除/尺寸调整、表格单元格编辑与增删行列、撤销重做；保存后导出为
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
                    可编辑单元格内容，添加或删除行、列
                  </span>
                </div>
                <div className="space-y-3">
                  {tables.map((table, tableIndex) => {
                    const rows = tableRowsOf(table)
                    const rowCount = rows.length
                    const colCount = rows[0]?.length ?? 0
                    const modified = modifiedTables.includes(table)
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
                              data-testid={`doc-edit-table-add-row-${table.sourceIndex}`}
                              className="h-7"
                            >
                              添加行
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => addTableColumn(table)}
                              data-testid={`doc-edit-table-add-col-${table.sourceIndex}`}
                              className="h-7"
                            >
                              添加列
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
                        <div className="overflow-x-auto">
                          <table className="w-full border-collapse text-label">
                            <tbody>
                              {rows.map((row, rowIndex) => (
                                <tr key={rowIndex}>
                                  {row.map((cell, colIndex) => (
                                    <td
                                      key={colIndex}
                                      className="border border-border p-0 align-top"
                                    >
                                      <textarea
                                        value={cell}
                                        rows={1}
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
                                        className="block min-h-8 w-full min-w-[96px] resize-y bg-transparent px-2 py-1 text-label text-foreground outline-none focus:bg-muted/40"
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
