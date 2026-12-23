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
  Bold,
  FileText,
  Italic,
  Loader2,
  RotateCcw,
  Save,
  Table2,
  Underline,
  X,
} from 'lucide-react'
import { Button, Textarea } from '@ihui/ui-react'
import { toast } from '@/components/common'
import { downloadBlob } from '@/lib/download'
import {
  extractPptxEditorSeed,
  patchPptxEdits,
  type PptxEditorSeed,
  type PptxEditorReason,
  type PptxEditableTable,
  type PptxEditableTableCell,
  type PptxEditableTextBlock,
  type PptxPatchReason,
  type PptxTableCellEdit,
  type PptxTextAlign,
  type PptxTextEdit,
  type PptxTextStyle,
  type PptxTextStyleState,
} from '@/lib/pptx-revision'

const PPTX_MIME = 'application/vnd.openxmlformats-officedocument.presentationml.presentation'
const FONT_SIZE_OPTIONS = [12, 14, 16, 18, 20, 24, 28, 32, 36, 40, 48, 54, 60, 72]
const ALIGN_OPTIONS: readonly { readonly value: PptxTextAlign; readonly label: string }[] = [
  { value: 'left', label: '左对齐' },
  { value: 'center', label: '居中对齐' },
  { value: 'right', label: '右对齐' },
  { value: 'justify', label: '两端对齐' },
]

function safeHexColor(value: string): string {
  return /^#[0-9a-fA-F]{6}$/.test(value) ? value.toLowerCase() : '#111827'
}

function toggleButtonClass(active: boolean): string {
  return active ? 'h-7 w-7 p-0 bg-primary/10 text-foreground' : 'h-7 w-7 p-0'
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
  if (next.color !== base.color) patch.color = next.color
  if (next.align !== base.align) patch.align = next.align
  return Object.keys(patch).length > 0 ? patch : null
}

interface PptxEditPanelProps {
  readonly file: Blob
  readonly name: string
  readonly onClose: () => void
  /** 保存成功后把编辑稿交给查看器刷新预览。 */
  readonly onSaved?: (blob: Blob, name: string) => void
}

function editedFileName(name: string): string {
  const dot = name.lastIndexOf('.')
  return dot > 0 ? `${name.slice(0, dot)}-编辑稿${name.slice(dot)}` : `${name}-编辑稿.pptx`
}

function loadReasonText(reason: PptxEditorReason | undefined): string {
  switch (reason) {
    case 'zip-failed':
      return '读取演示文稿失败，文件可能已损坏。'
    case 'no-slides':
      return '这份演示文稿没有可编辑的幻灯片。'
    default:
      return '请选择有效的 .pptx 演示文稿。'
  }
}

function patchReasonText(reason: PptxPatchReason | undefined): string {
  switch (reason) {
    case 'zip-failed':
      return '写回演示文稿失败，请重试。'
    case 'no-slides':
    case 'slide-missing':
      return '演示文稿结构与原文件对不上，暂时无法写回。'
    case 'table-missing':
    case 'cell-missing':
      return '表格结构发生变化，找不到要写回的单元格。'
    case 'xml-failed':
      return '读取幻灯片内容失败，暂时无法写回。'
    default:
      return '保存失败，请稍后重试。'
  }
}

/**
 * 统一办公系统的演示文稿编辑面板：按幻灯片修改文本框内容、文字样式与表格单元格内容并写回 .pptx，
 * 保留原文件的图片、版式与未改动的文字样式，导出为编辑稿而不覆盖原文件。
 */
export function PptxEditPanel({ file, name, onClose, onSaved }: PptxEditPanelProps) {
  const [seed, setSeed] = React.useState<PptxEditorSeed | null>(null)
  const [originalBytes, setOriginalBytes] = React.useState<ArrayBuffer | null>(null)
  const [drafts, setDrafts] = React.useState<Record<string, string>>({})
  const [styleDrafts, setStyleDrafts] = React.useState<Record<string, PptxTextStyleState>>({})
  const [activeSlide, setActiveSlide] = React.useState<number>(1)
  const [loading, setLoading] = React.useState(true)
  const [loadError, setLoadError] = React.useState('')
  const [saving, setSaving] = React.useState(false)

  React.useEffect(() => {
    let cancelled = false
    setLoading(true)
    setLoadError('')
    setSeed(null)
    setOriginalBytes(null)
    setDrafts({})
    setStyleDrafts({})
    void file
      .arrayBuffer()
      .then(async (buffer) => {
        const result = await extractPptxEditorSeed(buffer)
        if (cancelled) return
        if (result.reason) {
          setLoadError(loadReasonText(result.reason))
          return
        }
        setOriginalBytes(buffer)
        setSeed(result)
        setActiveSlide(result.slides[0]?.index ?? 1)
      })
      .catch(() => {
        if (!cancelled) setLoadError('读取演示文稿失败，请稍后重试。')
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [file])

  const active = React.useMemo(
    () => seed?.slides.find((slide) => slide.index === activeSlide) ?? seed?.slides[0] ?? null,
    [activeSlide, seed],
  )

  const changedCount = React.useMemo(() => {
    if (!seed) return 0
    let count = 0
    for (const slide of seed.slides) {
      for (const block of slide.blocks) {
        const textChanged = (drafts[block.id] ?? block.text) !== block.text
        const styleDraft = styleDrafts[block.id]
        const styleChanged = styleDraft ? stylePatchOf(block.style, styleDraft) !== null : false
        if (textChanged || styleChanged) count += 1
      }
      for (const table of slide.tables) {
        for (const cell of table.cells) {
          if ((drafts[cell.id] ?? cell.text) !== cell.text) count += 1
        }
      }
    }
    return count
  }, [drafts, seed, styleDrafts])

  const setDraft = (id: string, text: string) => {
    setDrafts((prev) => ({ ...prev, [id]: text }))
  }

  const setBlockStyle = (block: PptxEditableTextBlock, patch: Partial<PptxTextStyleState>) => {
    setStyleDrafts((prev) => {
      const base = prev[block.id] ?? block.style
      return { ...prev, [block.id]: { ...base, ...patch } }
    })
  }

  const resetBlock = (block: PptxEditableTextBlock) => {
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
  }

  const resetTable = (table: PptxEditableTable) => {
    setDrafts((prev) => {
      const next = { ...prev }
      for (const cell of table.cells) delete next[cell.id]
      return next
    })
  }

  const save = async () => {
    if (!originalBytes || !seed || saving) return
    const textEdits: PptxTextEdit[] = []
    const cellEdits: PptxTableCellEdit[] = []
    for (const slide of seed.slides) {
      for (const block of slide.blocks) {
        const text = drafts[block.id] ?? block.text
        const styleDraft = styleDrafts[block.id]
        const stylePatch = styleDraft ? stylePatchOf(block.style, styleDraft) : null
        if (text !== block.text || stylePatch) {
          textEdits.push({
            slideIndex: block.slideIndex,
            sourceIndex: block.sourceIndex,
            text,
            ...(stylePatch ? { style: stylePatch } : {}),
          })
        }
      }
      for (const table of slide.tables) {
        for (const cell of table.cells) {
          const text = drafts[cell.id] ?? cell.text
          if (text !== cell.text) {
            cellEdits.push({
              slideIndex: cell.slideIndex,
              sourceIndex: cell.sourceIndex,
              row: cell.row,
              col: cell.col,
              text,
            })
          }
        }
      }
    }
    const totalEdits = textEdits.length + cellEdits.length
    if (totalEdits === 0) {
      toast.error('还没有修改任何内容。')
      return
    }
    setSaving(true)
    try {
      const result = await patchPptxEdits(originalBytes, { textEdits, cellEdits })
      if (!result.bytes) {
        toast.error(patchReasonText(result.reason))
        return
      }
      const copy = new Uint8Array(result.bytes.byteLength)
      copy.set(result.bytes)
      const output = new Blob([copy], { type: PPTX_MIME })
      const outputName = editedFileName(name)
      downloadBlob(output, outputName, { revokeDelayMs: 30_000 })
      toast.success(`已生成编辑稿：${outputName}（修改 ${totalEdits} 处内容）`)
      onSaved?.(output, outputName)
    } catch {
      toast.error('保存失败，请稍后重试。')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div data-testid="pptx-edit-panel" className="flex min-h-0 flex-1 flex-col bg-shell-panel">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-4 py-2">
        <div className="min-w-0 text-label text-muted-foreground">
          <span className="font-medium text-foreground">编辑演示文稿</span>
          <span className="mx-1.5">·</span>
          <span>
            按幻灯片修改文本框内容与样式、表格内容，保存后导出为 PPT
            编辑稿，原文件不被覆盖；图片与版式保持不变。
          </span>
          {changedCount > 0 ? (
            <span className="ml-2 rounded bg-primary/10 px-1.5 py-0.5 text-size-badge text-foreground">
              已修改 {changedCount} 处
            </span>
          ) : null}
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
            disabled={loading || saving || !!loadError || changedCount === 0}
            className="gap-1.5"
            data-testid="pptx-edit-save"
          >
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
            {saving ? '正在生成…' : '保存为 PPT'}
          </Button>
        </div>
      </div>

      <div className="flex min-h-0 flex-1">
        {loading ? (
          <div className="empty-state-center flex-1">
            <Loader2 className="mr-2 h-5 w-5 animate-spin" />
            正在准备演示文稿编辑…
          </div>
        ) : loadError ? (
          <div className="flex-1 p-4">
            <div className="rounded-md bg-destructive/5 px-3 py-3 text-body text-destructive">
              {loadError}
            </div>
          </div>
        ) : (
          <>
            <aside className="w-44 shrink-0 overflow-y-auto border-r border-border bg-background p-2">
              <div className="mb-2 px-1 text-size-badge text-muted-foreground">
                幻灯片 {seed?.slides.length ?? 0} 张
              </div>
              <div className="flex flex-col gap-1">
                {seed?.slides.map((slide) => {
                  const modified =
                    slide.blocks.some((block) => {
                      const styleDraft = styleDrafts[block.id]
                      return (
                        (drafts[block.id] ?? block.text) !== block.text ||
                        (styleDraft ? stylePatchOf(block.style, styleDraft) !== null : false)
                      )
                    }) ||
                    slide.tables.some((table) =>
                      table.cells.some((cell) => (drafts[cell.id] ?? cell.text) !== cell.text),
                    )
                  const isActive = slide.index === active?.index
                  return (
                    <button
                      key={slide.index}
                      type="button"
                      data-testid={`pptx-edit-slide-${slide.index}`}
                      onClick={() => setActiveSlide(slide.index)}
                      aria-current={isActive ? 'true' : undefined}
                      className={
                        isActive
                          ? 'flex items-start gap-2 rounded-md border border-line-selected bg-primary/10 px-2 py-1.5 text-left text-label text-foreground'
                          : 'flex items-start gap-2 rounded-md border border-transparent px-2 py-1.5 text-left text-label text-muted-foreground hover:bg-muted hover:text-foreground'
                      }
                    >
                      <span className="mt-0.5 shrink-0 tabular-nums text-size-badge">
                        {slide.index}
                      </span>
                      <span className="min-w-0 flex-1 truncate">{slide.title}</span>
                      {modified ? (
                        <span
                          className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-primary"
                          aria-hidden
                        />
                      ) : null}
                    </button>
                  )
                })}
              </div>
            </aside>

            <div className="min-h-0 flex-1 overflow-y-auto p-4">
              {!active ? (
                <div className="empty-state-center">没有可编辑的幻灯片。</div>
              ) : (
                <div className="mx-auto flex w-full max-w-4xl flex-col gap-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <div className="text-body font-medium text-foreground">
                      第 {active.index} 张幻灯片
                    </div>
                    <span className="text-size-badge text-muted-foreground">
                      {active.blocks.length === 0 && active.tables.length === 0
                        ? '这张幻灯片没有可编辑内容'
                        : [
                            active.blocks.length > 0 ? `${active.blocks.length} 个文本框` : null,
                            active.tables.length > 0 ? `${active.tables.length} 个表格` : null,
                          ]
                            .filter(Boolean)
                            .join(' · ')}
                    </span>
                    {active.otherShapeCount > 0 ? (
                      <span className="text-size-badge text-muted-foreground">
                        · {active.otherShapeCount} 个图片等元素保持不变
                      </span>
                    ) : null}
                  </div>

                  {active.notes ? (
                    <div className="rounded-md border border-border bg-background px-3 py-2 text-label text-muted-foreground">
                      <span className="mr-1.5 font-medium text-foreground">演讲备注</span>
                      {active.notes}
                    </div>
                  ) : null}

                  {active.blocks.length === 0 && active.tables.length === 0 ? (
                    <div className="empty-state-center">
                      <FileText className="mr-2 h-5 w-5" />
                      这张幻灯片没有可编辑的文本框或表格，切到其他幻灯片继续编辑。
                    </div>
                  ) : (
                    <>
                      {active.blocks.map((block) => {
                        const current = drafts[block.id] ?? block.text
                        const style = styleDrafts[block.id] ?? block.style
                        const styleModified = stylePatchOf(block.style, style) !== null
                        const modified = current !== block.text || styleModified
                        const lines = Math.min(12, Math.max(2, current.split('\n').length + 1))
                        const sizeValue = Number.isInteger(style.fontSizePt)
                          ? style.fontSizePt
                          : Math.round(style.fontSizePt * 10) / 10
                        const sizeOptions = FONT_SIZE_OPTIONS.includes(sizeValue)
                          ? FONT_SIZE_OPTIONS
                          : [...FONT_SIZE_OPTIONS, sizeValue].sort((a, b) => a - b)
                        return (
                          <div
                            key={block.id}
                            data-testid={`pptx-edit-block-${block.slideIndex}-${block.sourceIndex}`}
                            className="rounded-lg border border-border bg-background p-3"
                          >
                            <div className="mb-1.5 flex items-center justify-between gap-2">
                              <div className="flex min-w-0 items-center gap-1.5 text-label">
                                <span className="truncate font-medium text-foreground">
                                  {block.name}
                                </span>
                                <span className="shrink-0 text-size-badge text-muted-foreground">
                                  {block.paragraphCount} 段
                                </span>
                                {modified ? (
                                  <span className="shrink-0 rounded bg-primary/10 px-1.5 py-0.5 text-size-badge text-foreground">
                                    已修改
                                  </span>
                                ) : null}
                              </div>
                              {modified ? (
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => resetBlock(block)}
                                  className="gap-1"
                                  aria-label={`恢复 ${block.name} 原文`}
                                >
                                  <RotateCcw className="h-3.5 w-3.5" />
                                  恢复原文
                                </Button>
                              ) : null}
                            </div>
                            <div className="mb-1.5 flex flex-wrap items-center gap-1">
                              <select
                                value={sizeValue}
                                onChange={(event) =>
                                  setBlockStyle(block, { fontSizePt: Number(event.target.value) })
                                }
                                aria-label={`${block.name} 字号`}
                                title="字号"
                                data-testid={`pptx-edit-fontsize-${block.slideIndex}-${block.sourceIndex}`}
                                className="h-7 rounded-md border border-border bg-background px-1.5 text-label text-foreground outline-none focus-visible:border-primary"
                              >
                                {sizeOptions.map((size) => (
                                  <option key={size} value={size}>
                                    {size} 号
                                  </option>
                                ))}
                              </select>
                              <span className="mx-0.5 h-4 w-px bg-border" aria-hidden />
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => setBlockStyle(block, { bold: !style.bold })}
                                aria-label={`${block.name} 加粗`}
                                aria-pressed={style.bold}
                                title="加粗"
                                data-testid={`pptx-edit-bold-${block.slideIndex}-${block.sourceIndex}`}
                                className={toggleButtonClass(style.bold)}
                              >
                                <Bold className="h-3.5 w-3.5" />
                              </Button>
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => setBlockStyle(block, { italic: !style.italic })}
                                aria-label={`${block.name} 斜体`}
                                aria-pressed={style.italic}
                                title="斜体"
                                data-testid={`pptx-edit-italic-${block.slideIndex}-${block.sourceIndex}`}
                                className={toggleButtonClass(style.italic)}
                              >
                                <Italic className="h-3.5 w-3.5" />
                              </Button>
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() =>
                                  setBlockStyle(block, { underline: !style.underline })
                                }
                                aria-label={`${block.name} 下划线`}
                                aria-pressed={style.underline}
                                title="下划线"
                                data-testid={`pptx-edit-underline-${block.slideIndex}-${block.sourceIndex}`}
                                className={toggleButtonClass(style.underline)}
                              >
                                <Underline className="h-3.5 w-3.5" />
                              </Button>
                              <span className="mx-0.5 h-4 w-px bg-border" aria-hidden />
                              {ALIGN_OPTIONS.map((item) => (
                                <Button
                                  key={item.value}
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => setBlockStyle(block, { align: item.value })}
                                  aria-label={`${block.name} ${item.label}`}
                                  aria-pressed={style.align === item.value}
                                  title={item.label}
                                  data-testid={`pptx-edit-align-${item.value}-${block.slideIndex}-${block.sourceIndex}`}
                                  className={toggleButtonClass(style.align === item.value)}
                                >
                                  {alignIconOf(item.value)}
                                </Button>
                              ))}
                              <span className="mx-0.5 h-4 w-px bg-border" aria-hidden />
                              <label className="inline-flex h-7 cursor-pointer items-center gap-1 rounded-md border border-border bg-background px-1.5 text-size-badge text-muted-foreground hover:bg-muted">
                                <input
                                  type="color"
                                  value={safeHexColor(style.color)}
                                  onChange={(event) =>
                                    setBlockStyle(block, {
                                      color: event.target.value.toUpperCase(),
                                    })
                                  }
                                  aria-label={`${block.name} 文字颜色`}
                                  title="文字颜色"
                                  data-testid={`pptx-edit-color-${block.slideIndex}-${block.sourceIndex}`}
                                  className="h-4 w-4 cursor-pointer border-0 bg-transparent p-0"
                                />
                                字色
                              </label>
                            </div>
                            <Textarea
                              value={current}
                              onChange={(event) => setDraft(block.id, event.target.value)}
                              rows={lines}
                              aria-label={`${active.index} 页 ${block.name} 文本`}
                              placeholder="输入文本框内容，换行可分段"
                              data-testid={`pptx-edit-textarea-${block.slideIndex}-${block.sourceIndex}`}
                              className="min-h-20 resize-y font-sans text-body leading-6"
                            />
                          </div>
                        )
                      })}

                      {active.tables.map((table) => {
                        const tableModified = table.cells.some(
                          (cell) => (drafts[cell.id] ?? cell.text) !== cell.text,
                        )
                        return (
                          <div
                            key={table.id}
                            data-testid={`pptx-edit-table-${table.slideIndex}-${table.sourceIndex}`}
                            className="rounded-lg border border-border bg-background p-3"
                          >
                            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                              <div className="flex min-w-0 items-center gap-1.5 text-label">
                                <Table2 className="h-4 w-4 shrink-0 text-muted-foreground" />
                                <span className="truncate font-medium text-foreground">
                                  {table.name}
                                </span>
                                <span className="shrink-0 text-size-badge text-muted-foreground">
                                  {table.rowCount} 行 × {table.colCount} 列
                                </span>
                                {tableModified ? (
                                  <span className="shrink-0 rounded bg-primary/10 px-1.5 py-0.5 text-size-badge text-foreground">
                                    已修改
                                  </span>
                                ) : null}
                              </div>
                              {tableModified ? (
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => resetTable(table)}
                                  className="gap-1"
                                  aria-label={`恢复 ${table.name} 原文`}
                                >
                                  <RotateCcw className="h-3.5 w-3.5" />
                                  恢复表格原文
                                </Button>
                              ) : null}
                            </div>
                            <div className="overflow-x-auto">
                              <table className="w-full table-fixed border-collapse">
                                <thead>
                                  <tr>
                                    <th className="w-8 border border-border bg-muted/40 px-2 py-1 text-size-badge font-normal text-muted-foreground" />
                                    {Array.from({ length: table.colCount }, (_, col) => (
                                      <th
                                        key={col}
                                        className="border border-border bg-muted/40 px-2 py-1 text-size-badge font-normal text-muted-foreground"
                                      >
                                        {col + 1}
                                      </th>
                                    ))}
                                  </tr>
                                </thead>
                                <tbody>
                                  {Array.from({ length: table.rowCount }, (_, row) => (
                                    <tr key={row}>
                                      <td className="border border-border bg-muted/40 px-2 py-1 text-center text-size-badge text-muted-foreground">
                                        {row + 1}
                                      </td>
                                      {table.cells
                                        .filter((cell) => cell.row === row)
                                        .sort((a, b) => a.col - b.col)
                                        .map((cell: PptxEditableTableCell) => {
                                          const current = drafts[cell.id] ?? cell.text
                                          const modified = current !== cell.text
                                          return (
                                            <td
                                              key={cell.id}
                                              className={
                                                modified
                                                  ? 'border border-primary/60 bg-primary/5 p-1 align-top'
                                                  : 'border border-border p-1 align-top'
                                              }
                                            >
                                              <Textarea
                                                value={current}
                                                onChange={(event) =>
                                                  setDraft(cell.id, event.target.value)
                                                }
                                                rows={Math.min(
                                                  4,
                                                  Math.max(1, current.split('\n').length),
                                                )}
                                                aria-label={`${active.index} 页 ${table.name} ${cell.name}`}
                                                placeholder="输入内容"
                                                data-testid={`pptx-edit-cell-${cell.slideIndex}-${cell.sourceIndex}-${cell.row}-${cell.col}`}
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
