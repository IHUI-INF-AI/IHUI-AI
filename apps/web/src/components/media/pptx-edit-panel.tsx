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
  Copy,
  FileText,
  ImagePlus,
  Italic,
  Loader2,
  Plus,
  RotateCcw,
  Save,
  Table2,
  Trash2,
  Underline,
  X,
} from 'lucide-react'
import { Button, Textarea } from '@ihui/ui-react'
import { Tooltip } from '@/components/feedback'
import { toast } from '@/components/common'
import { downloadBlob } from '@/lib/download'
import {
  defaultPptxImageBox,
  extractPptxEditorSeed,
  patchPptxEdits,
  type PptxDeckSlide,
  type PptxEditorSeed,
  type PptxEditorReason,
  type PptxEditableImage,
  type PptxEditableTable,
  type PptxEditableTableCell,
  type PptxEditableTextBlock,
  type PptxNewImage,
  type PptxPatchReason,
  type PptxSlideBoxEdit,
  type PptxSlideCellEdit,
  type PptxSlideImageBoxEdit,
  type PptxSlideImageEdit,
  type PptxSlideTextEdit,
  type PptxTableCellEdit,
  type PptxTextBoxGeometry,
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
const GEOMETRY_FIELDS: readonly {
  readonly key: keyof PptxTextBoxGeometry
  readonly label: string
  readonly aria: string
}[] = [
  { key: 'x', label: '左', aria: '左边距' },
  { key: 'y', label: '上', aria: '上边距' },
  { key: 'w', label: '宽', aria: '宽度' },
  { key: 'h', label: '高', aria: '高度' },
]
const BLANK_TITLE_STYLE: PptxTextStyleState = {
  fontSizePt: 32,
  bold: true,
  italic: false,
  underline: false,
  color: '#111827',
  align: 'left',
}
const BLANK_BODY_STYLE: PptxTextStyleState = {
  fontSizePt: 18,
  bold: false,
  italic: false,
  underline: false,
  color: '#111827',
  align: 'left',
}

interface UiTextBlock extends PptxEditableTextBlock {
  readonly patchText: string
  readonly patchStyle: PptxTextStyleState
  /** 用户在编辑面板中新增的文本框，写回时追加到幻灯片末尾。 */
  readonly added?: boolean
}

interface UiTableCell extends PptxEditableTableCell {
  readonly patchText: string
}

interface UiTable extends Omit<PptxEditableTable, 'cells'> {
  readonly cells: readonly UiTableCell[]
}

interface UiImage extends PptxEditableImage {
  readonly patchSrc: string
  /** 用户在编辑面板中新增的图片，写回时追加到幻灯片末尾。 */
  readonly added?: boolean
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
  readonly notes: string | null
  readonly otherShapeCount: number
}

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
        cells: table.cells.map((cell) => ({
          ...cell,
          id: `${tableKey}:${cell.row}:${cell.col}`,
          tableId: tableKey,
          patchText: cell.text,
        })),
      }
    })
    const images: UiImage[] = slide.images.map((image) => ({
      ...image,
      id: `${key}:image:${image.sourceIndex}`,
      patchSrc: image.src,
    }))
    return {
      key,
      originIndex: slide.index,
      blank: false,
      title: slide.title,
      blocks,
      tables,
      images,
      notes: slide.notes,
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
  return originalImageSourcesForSlide(seed, slide).filter((sourceIndex) => !remaining.has(sourceIndex))
}

function imageMimeOfFile(file: File): string | null {
  const declared = file.type.toLowerCase()
  if (declared === 'image/png' || declared === 'image/jpeg' || declared === 'image/gif') {
    return declared
  }
  if (declared === 'image/jpg') return 'image/jpeg'
  const ext = file.name.toLowerCase().split('.').pop() ?? ''
  if (ext === 'png') return 'image/png'
  if (ext === 'jpg' || ext === 'jpeg') return 'image/jpeg'
  if (ext === 'gif') return 'image/gif'
  return null
}

async function readImageFileAsDataUrl(file: File): Promise<string | null> {
  const mime = imageMimeOfFile(file)
  if (!mime) return null
  try {
    const buffer =
      typeof file.arrayBuffer === 'function'
        ? await file.arrayBuffer()
        : await new Promise<ArrayBuffer>((resolve, reject) => {
            const reader = new FileReader()
            reader.onload = () => resolve(reader.result as ArrayBuffer)
            reader.onerror = () => reject(new Error('read-failed'))
            reader.readAsArrayBuffer(file)
          })
    const bytes = new Uint8Array(buffer)
    let binary = ''
    const chunk = 0x8000
    for (let offset = 0; offset < bytes.length; offset += chunk) {
      binary += String.fromCharCode(...bytes.subarray(offset, offset + chunk))
    }
    return `data:${mime};base64,${btoa(binary)}`
  } catch {
    return null
  }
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
    case 'image-invalid':
      return '图片格式不受支持，请选择 PNG、JPEG 或 GIF 图片。'
    case 'image-missing':
      return '幻灯片里找不到要修改的图片，请重新打开后再试。'
    case 'deck-failed':
      return '幻灯片结构处理失败，请重试。'
    case 'xml-failed':
      return '读取幻灯片内容失败，暂时无法写回。'
    default:
      return '保存失败，请稍后重试。'
  }
}

/**
 * 统一办公系统的演示文稿编辑面板：按幻灯片修改文本框内容、文字样式、位置尺寸、表格单元格内容、图片与演讲备注并写回 .pptx，
 * 保留原文件的版式与未改动的文字样式，导出为编辑稿而不覆盖原文件。
 */
export function PptxEditPanel({ file, name, onClose, onSaved }: PptxEditPanelProps) {
  const [seed, setSeed] = React.useState<PptxEditorSeed | null>(null)
  const [originalBytes, setOriginalBytes] = React.useState<ArrayBuffer | null>(null)
  const [slides, setSlides] = React.useState<UiSlide[]>([])
  const [drafts, setDrafts] = React.useState<Record<string, string>>({})
  const [styleDrafts, setStyleDrafts] = React.useState<Record<string, PptxTextStyleState>>({})
  const [boxDrafts, setBoxDrafts] = React.useState<Record<string, PptxTextBoxGeometry>>({})
  const [imageDrafts, setImageDrafts] = React.useState<Record<string, string>>({})
  const [imageBoxDrafts, setImageBoxDrafts] = React.useState<Record<string, PptxTextBoxGeometry>>({})
  const [notesDrafts, setNotesDrafts] = React.useState<Record<string, string>>({})
  const [activeSlideKey, setActiveSlideKey] = React.useState<string>('')
  const [loading, setLoading] = React.useState(true)
  const [loadError, setLoadError] = React.useState('')
  const [saving, setSaving] = React.useState(false)
  const nextSlideKey = React.useRef(1)
  const nextBlockSource = React.useRef(1000)
  const nextImageSource = React.useRef(1000)
  const imageInputRef = React.useRef<HTMLInputElement>(null)
  const imageInputTarget = React.useRef<string | null>(null)

  React.useEffect(() => {
    let cancelled = false
    setLoading(true)
    setLoadError('')
    setSeed(null)
    setOriginalBytes(null)
    setSlides([])
    setActiveSlideKey('')
    setDrafts({})
    setStyleDrafts({})
    setBoxDrafts({})
    setImageDrafts({})
    setImageBoxDrafts({})
    setNotesDrafts({})
    nextSlideKey.current = 1
    nextBlockSource.current = 1000
    nextImageSource.current = 1000
    imageInputTarget.current = null
    void file
      .arrayBuffer()
      .then(async (buffer) => {
        const result = await extractPptxEditorSeed(buffer)
        if (cancelled) return
        if (result.reason) {
          setLoadError(loadReasonText(result.reason))
          return
        }
        const nextSlides = uiSlidesFromSeed(result)
        setOriginalBytes(buffer)
        setSeed(result)
        setSlides(nextSlides)
        setActiveSlideKey(nextSlides[0]?.key ?? '')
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
    () => slides.find((slide) => slide.key === activeSlideKey) ?? slides[0] ?? null,
    [activeSlideKey, slides],
  )
  const activeIndex = active ? slides.findIndex((slide) => slide.key === active.key) : -1
  const activeNumber = activeIndex >= 0 ? activeIndex + 1 : 0
  const activeNotes = active ? (notesDrafts[active.key] ?? active.notes ?? '') : ''
  const activeNotesModified = active ? activeNotes !== (active.notes ?? '') : false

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
        for (const cell of table.cells) {
          if ((drafts[cell.id] ?? cell.text) !== cell.text) count += 1
        }
      }
    }
    return count
  }, [drafts, slides, styleDrafts])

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
        if (image.added) {
          count += 1
          continue
        }
        const currentSrc = imageDrafts[image.id] ?? image.src
        if (currentSrc !== image.patchSrc) count += 1
        const draft = imageBoxDrafts[image.id]
        if (draft && !sameBox(draft, image.box)) count += 1
      }
    }
    return count
  }, [imageBoxDrafts, imageDrafts, seed, slides])

  const notesChanges = React.useMemo(() => {
    let count = 0
    for (const slide of slides) {
      const draft = notesDrafts[slide.key]
      if (draft !== undefined && draft !== (slide.notes ?? '')) count += 1
    }
    return count
  }, [notesDrafts, slides])

  const changedCount =
    contentChangedCount +
    structuralChanges +
    shapeChanges +
    layoutChanges +
    imageChanges +
    notesChanges
  const usesDeckPlan =
    structuralChanges > 0 ||
    shapeChanges > 0 ||
    layoutChanges > 0 ||
    imageChanges > 0 ||
    notesChanges > 0

  const slideTitleOf = (slide: UiSlide): string => {
    const first = slide.blocks[0]
    const text = first ? (drafts[first.id] ?? first.text) : ''
    const line = text
      .split('\n')
      .find((item) => item.trim())
      ?.trim()
    return line || (slide.blank ? '新幻灯片' : slide.title)
  }

  const slideIsModified = (slide: UiSlide): boolean => {
    if (slide.blank || slide.copyOfIndex !== undefined) return true
    if (deletedTextSourcesOf(seed, slide).length > 0) return true
    if (deletedImageSourcesOf(seed, slide).length > 0) return true
    if (slide.blocks.some((block) => block.added)) return true
    const blockChanged = slide.blocks.some((block) => {
      const styleDraft = styleDrafts[block.id]
      const boxDraft = boxDrafts[block.id]
      return (
        (drafts[block.id] ?? block.text) !== block.text ||
        (styleDraft ? stylePatchOf(block.style, styleDraft) !== null : false) ||
        (boxDraft && !block.added ? !sameBox(boxDraft, block.box) : false)
      )
    })
    if (blockChanged) return true
    const imageChanged = slide.images.some((image) => {
      if (image.added) return true
      const srcDraft = imageDrafts[image.id]
      const boxDraft = imageBoxDrafts[image.id]
      return (
        (srcDraft !== undefined && srcDraft !== image.patchSrc) ||
        (boxDraft !== undefined && !sameBox(boxDraft, image.box))
      )
    })
    if (imageChanged) return true
    if ((notesDrafts[slide.key] ?? slide.notes ?? '') !== (slide.notes ?? '')) return true
    return slide.tables.some((table) =>
      table.cells.some((cell) => (drafts[cell.id] ?? cell.text) !== cell.text),
    )
  }

  const setNotesDraft = (slideKey: string, text: string) => {
    setNotesDrafts((prev) => ({ ...prev, [slideKey]: text }))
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
    setBoxDrafts((prev) => ({
      ...prev,
      [block.id]: { ...base, [field]: Math.round(percent) / 100 },
    }))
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
  }

  const resetTable = (table: UiTable) => {
    setDrafts((prev) => {
      const next = { ...prev }
      for (const cell of table.cells) delete next[cell.id]
      return next
    })
  }

  const setImageBox = (
    image: UiImage,
    field: keyof PptxTextBoxGeometry,
    percentValue: number,
  ) => {
    if (!Number.isFinite(percentValue)) return
    const min = field === 'w' || field === 'h' ? 1 : 0
    const percent = Math.min(100, Math.max(min, percentValue))
    const base = imageBoxDrafts[image.id] ?? image.box
    setImageBoxDrafts((prev) => ({
      ...prev,
      [image.id]: { ...base, [field]: Math.round(percent) / 100 },
    }))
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
  }

  const chooseAddImage = () => {
    if (!active) return
    imageInputTarget.current = null
    imageInputRef.current?.click()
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
      toast.error('请选择 PNG、JPEG 或 GIF 图片。')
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
                    item.id === targetId
                      ? { ...item, src: dataUrl, patchSrc: dataUrl }
                      : item,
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
    while (usedNames.has(`图片 ${ordinal}`)) ordinal += 1
    const sourceIndex = nextImageSource.current++
    const box = defaultPptxImageBox(dataUrl, seed?.cx ?? 12192000, seed?.cy ?? 6858000)
    const image: UiImage = {
      id: `${slideKey}:image:${sourceIndex}`,
      slideIndex: slideIndex || 1,
      sourceIndex,
      name: `图片 ${ordinal}`,
      src: dataUrl,
      box,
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
    while (usedNames.has(`文本框 ${ordinal}`)) ordinal += 1
    const sourceIndex = nextBlockSource.current++
    const addedCount = active.blocks.filter((block) => block.added).length
    const block: UiTextBlock = {
      id: `${active.key}:added:${sourceIndex}`,
      slideIndex: activeNumber,
      sourceIndex,
      name: `文本框 ${ordinal}`,
      text: '新文本框',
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

  const deleteBlock = (block: UiTextBlock) => {
    if (!active) return
    if (active.blank && !block.added) {
      toast.error('空白幻灯片自带的标题和正文请保留，可直接清空内容。')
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
    const key = `new-${nextSlideKey.current++}`
    const nextSlide: UiSlide = {
      key,
      blank: true,
      title: '新幻灯片',
      notes: null,
      otherShapeCount: 0,
      blocks: [
        {
          id: `${key}:0`,
          slideIndex: activeNumber,
          sourceIndex: 0,
          name: '标题 1',
          text: '新幻灯片',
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
          name: '正文 1',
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
    }
    insertAfterActive(nextSlide)
  }

  const duplicateSlide = () => {
    if (!active) return
    const key = `copy-${nextSlideKey.current++}`
    const blankCopy = active.blank
    const currentNotes = notesDrafts[active.key] ?? active.notes ?? ''
    const copiedBoxDrafts: Record<string, PptxTextBoxGeometry> = {}
    const copiedImageBoxDrafts: Record<string, PptxTextBoxGeometry> = {}
    const copyBlocks: UiTextBlock[] = active.blocks.map((block) => {
      const currentText = drafts[block.id] ?? block.text
      const currentStyle = styleDrafts[block.id] ?? block.style
      const newId = `${key}:${block.sourceIndex}`
      const currentBox = boxDrafts[block.id]
      if (currentBox) copiedBoxDrafts[newId] = currentBox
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
        cells: table.cells.map((cell) => {
          const currentText = drafts[cell.id] ?? cell.text
          return {
            ...cell,
            id: `${tableKey}:${cell.row}:${cell.col}`,
            tableId: tableKey,
            text: currentText,
            patchText: blankCopy ? currentText : cell.patchText,
          }
        }),
      }
    })
    const copyImages: UiImage[] = active.images.map((image) => {
      const currentSrc = imageDrafts[image.id] ?? image.src
      const imageId = `${key}:image:${image.sourceIndex}`
      const currentBox = imageBoxDrafts[image.id]
      if (currentBox) copiedImageBoxDrafts[imageId] = currentBox
      return {
        ...image,
        id: imageId,
        src: currentSrc,
        patchSrc: image.added || blankCopy ? currentSrc : image.patchSrc,
      }
    })
    const nextSlide: UiSlide = {
      key,
      blank: blankCopy,
      ...(blankCopy ? {} : { copyOfIndex: active.copyOfIndex ?? active.originIndex }),
      title: active.title,
      blocks: copyBlocks,
      tables: copyTables,
      images: copyImages,
      notes: null,
      otherShapeCount: active.otherShapeCount,
    }
    setBoxDrafts((prev) => ({ ...prev, ...copiedBoxDrafts }))
    setImageBoxDrafts((prev) => ({ ...prev, ...copiedImageBoxDrafts }))
    if (currentNotes.length > 0) {
      setNotesDrafts((prev) => ({ ...prev, [key]: currentNotes }))
    }
    insertAfterActive(nextSlide)
  }

  const deleteSlide = () => {
    if (!active) return
    if (slides.length <= 1) {
      toast.error('至少需要保留一张幻灯片。')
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
    setNotesDrafts((prev) => {
      const next = { ...prev }
      delete next[active.key]
      return next
    })
    if (neighbor) setActiveSlideKey(neighbor.key)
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

  const save = async () => {
    if (!originalBytes || !seed || saving) return
    let totalEdits = 0
    let editsPayload: Parameters<typeof patchPptxEdits>[1]
    const addedTextBoxOf = (block: UiTextBlock) => ({
      name: block.name,
      text: drafts[block.id] ?? block.text,
      style: styleDrafts[block.id] ?? block.style,
      ...(boxDrafts[block.id] ? { box: boxDrafts[block.id] } : {}),
    })
    if (usesDeckPlan) {
      const deck: PptxDeckSlide[] = []
      for (const slide of slides) {
        if (slide.blank) {
          const titleBlock = slide.blocks.find((block) => block.sourceIndex === 0) ?? slide.blocks[0]
          const bodyBlock = slide.blocks.find((block) => block.sourceIndex === 1) ?? slide.blocks[1]
          const title = titleBlock ? (drafts[titleBlock.id] ?? titleBlock.text) : ''
          const body = bodyBlock ? (drafts[bodyBlock.id] ?? bodyBlock.text) : ''
          const titleStyle = titleBlock
            ? stylePatchOf(
                titleBlock.patchStyle,
                styleDrafts[titleBlock.id] ?? titleBlock.style,
              )
            : null
          const bodyStyle = bodyBlock
            ? stylePatchOf(bodyBlock.patchStyle, styleDrafts[bodyBlock.id] ?? bodyBlock.style)
            : null
          const extraTextBoxes = slide.blocks
            .filter((block) => block.added)
            .map(addedTextBoxOf)
          const addedImages: PptxNewImage[] = slide.images.map((image) => ({
            name: image.name,
            dataUrl: image.added ? image.src : (imageDrafts[image.id] ?? image.src),
            box: imageBoxDrafts[image.id] ?? image.box,
          }))
          const notes = notesDrafts[slide.key] ?? slide.notes ?? ''
          totalEdits += extraTextBoxes.length + addedImages.length + (notes.length > 0 ? 1 : 0)
          deck.push({
            kind: 'blank',
            title,
            body,
            ...(titleStyle ? { titleStyle } : {}),
            ...(bodyStyle ? { bodyStyle } : {}),
            ...(extraTextBoxes.length > 0 ? { extraTextBoxes } : {}),
            ...(addedImages.length > 0 ? { extraImages: addedImages } : {}),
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
          if (textChanged || stylePatch) {
            textEdits.push({
              sourceIndex: block.sourceIndex,
              text: currentText,
              ...(stylePatch ? { style: stylePatch } : {}),
            })
          }
          const boxDraft = boxDrafts[block.id]
          if (boxDraft && !sameBox(boxDraft, block.box)) {
            boxEdits.push({ sourceIndex: block.sourceIndex, box: boxDraft })
          }
        }
        const cellEdits: PptxSlideCellEdit[] = []
        for (const table of slide.tables) {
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
          }
        }
        const addedTextBoxes = slide.blocks.filter((block) => block.added).map(addedTextBoxOf)
        const deletedTextSources = deletedTextSourcesOf(seed, slide)
        const imageEdits: PptxSlideImageEdit[] = []
        const imageBoxEdits: PptxSlideImageBoxEdit[] = []
        const addedImages: PptxNewImage[] = []
        for (const image of slide.images) {
          const currentSrc = imageDrafts[image.id] ?? image.src
          const currentBox = imageBoxDrafts[image.id] ?? image.box
          if (image.added) {
            addedImages.push({ name: image.name, dataUrl: currentSrc, box: currentBox })
            continue
          }
          if (currentSrc !== image.patchSrc) {
            imageEdits.push({ sourceIndex: image.sourceIndex, dataUrl: currentSrc })
          }
          const boxDraft = imageBoxDrafts[image.id]
          if (boxDraft && !sameBox(boxDraft, image.box)) {
            imageBoxEdits.push({ sourceIndex: image.sourceIndex, box: boxDraft })
          }
        }
        const deletedImageSources = deletedImageSourcesOf(seed, slide)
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
        totalEdits +=
          textEdits.length +
          boxEdits.length +
          cellEdits.length +
          imageEdits.length +
          imageBoxEdits.length +
          addedTextBoxes.length +
          deletedTextSources.length +
          addedImages.length +
          deletedImageSources.length +
          (notesValue !== undefined ? 1 : 0)
        deck.push({
          kind: slide.copyOfIndex !== undefined ? 'copy' : 'keep',
          sourceIndex,
          ...(textEdits.length > 0 ? { textEdits } : {}),
          ...(boxEdits.length > 0 ? { boxEdits } : {}),
          ...(cellEdits.length > 0 ? { cellEdits } : {}),
          ...(imageEdits.length > 0 ? { imageEdits } : {}),
          ...(imageBoxEdits.length > 0 ? { imageBoxEdits } : {}),
          ...(deletedTextSources.length > 0 ? { deletedTextSources } : {}),
          ...(deletedImageSources.length > 0 ? { deletedImageSources } : {}),
          ...(addedTextBoxes.length > 0 ? { addedTextBoxes } : {}),
          ...(addedImages.length > 0 ? { addedImages } : {}),
          ...(notesValue !== undefined ? { notes: notesValue } : {}),
        })
      }
      editsPayload = { deck }
    } else {
      const textEdits: PptxTextEdit[] = []
      const cellEdits: PptxTableCellEdit[] = []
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
          }
        }
      }
      totalEdits = textEdits.length + cellEdits.length
      editsPayload = { textEdits, cellEdits }
    }
    if (
      totalEdits === 0 &&
      structuralChanges === 0 &&
      shapeChanges === 0 &&
      imageChanges === 0 &&
      notesChanges === 0
    ) {
      toast.error('还没有修改任何内容。')
      return
    }
    setSaving(true)
    try {
      const result = await patchPptxEdits(originalBytes, editsPayload)
      if (!result.bytes) {
        toast.error(patchReasonText(result.reason))
        return
      }
      const copy = new Uint8Array(result.bytes.byteLength)
      copy.set(result.bytes)
      const output = new Blob([copy], { type: PPTX_MIME })
      const outputName = editedFileName(name)
      downloadBlob(output, outputName, { revokeDelayMs: 30_000 })
      const adjusted = structuralChanges + shapeChanges
      const summary =
        adjusted > 0
          ? `修改 ${totalEdits} 处内容、调整 ${adjusted} 处结构`
          : `修改 ${totalEdits} 处内容`
      toast.success(`已生成编辑稿：${outputName}（${summary}）`)
      onSaved?.(output, outputName)
    } catch {
      toast.error('保存失败，请稍后重试。')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div data-testid="pptx-edit-panel" className="flex min-h-0 flex-1 flex-col bg-shell-panel">
      <input
        ref={imageInputRef}
        type="file"
        accept="image/png,image/jpeg,image/gif"
        className="hidden"
        data-testid="pptx-edit-image-input"
        onChange={(event) => void handleImageInputChange(event)}
      />
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-4 py-2">
        <div className="min-w-0 text-label text-muted-foreground">
          <span className="font-medium text-foreground">编辑演示文稿</span>
          <span className="mx-1.5">·</span>
          <span>
            按幻灯片修改文本框内容与样式、位置与尺寸、表格内容、图片与演讲备注，支持新增与删除文本框、插入替换删除图片，以及新增、复制、删除与调整幻灯片顺序；保存后导出为
            PPT 编辑稿，原文件不被覆盖。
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
            <aside className="w-52 shrink-0 overflow-y-auto border-r border-border bg-background p-2">
              <div className="mb-1 px-1 text-size-badge text-muted-foreground">
                幻灯片 {slides.length} 张
              </div>
              <div className="mb-2 flex items-center justify-between gap-0.5 px-1">
                <Tooltip content="新增空白幻灯片">
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={addBlankSlide}
                    aria-label="新增空白幻灯片"
                    data-testid="pptx-edit-add-slide"
                    className="h-7 w-7 p-0"
                  >
                    <Plus className="h-3.5 w-3.5" />
                  </Button>
                </Tooltip>
                <Tooltip content="复制当前幻灯片">
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={duplicateSlide}
                    disabled={!active}
                    aria-label="复制当前幻灯片"
                    data-testid="pptx-edit-duplicate-slide"
                    className="h-7 w-7 p-0"
                  >
                    <Copy className="h-3.5 w-3.5" />
                  </Button>
                </Tooltip>
                <Tooltip content="删除当前幻灯片">
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={deleteSlide}
                    disabled={!active || slides.length <= 1}
                    aria-label="删除当前幻灯片"
                    data-testid="pptx-edit-delete-slide"
                    className="h-7 w-7 p-0"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </Tooltip>
                <Tooltip content="当前幻灯片上移">
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => moveSlide(-1)}
                    disabled={!active || activeNumber <= 1}
                    aria-label="当前幻灯片上移"
                    data-testid="pptx-edit-move-up"
                    className="h-7 w-7 p-0"
                  >
                    <ArrowUp className="h-3.5 w-3.5" />
                  </Button>
                </Tooltip>
                <Tooltip content="当前幻灯片下移">
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => moveSlide(1)}
                    disabled={!active || activeNumber >= slides.length}
                    aria-label="当前幻灯片下移"
                    data-testid="pptx-edit-move-down"
                    className="h-7 w-7 p-0"
                  >
                    <ArrowDown className="h-3.5 w-3.5" />
                  </Button>
                </Tooltip>
              </div>
              <div className="flex flex-col gap-1">
                {slides.map((slide, position) => {
                  const modified = slideIsModified(slide)
                  const isActive = slide.key === active?.key
                  return (
                    <button
                      key={slide.key}
                      type="button"
                      data-testid={`pptx-edit-slide-${position + 1}`}
                      onClick={() => setActiveSlideKey(slide.key)}
                      aria-current={isActive ? 'true' : undefined}
                      className={
                        isActive
                          ? 'flex items-start gap-2 rounded-md border border-line-selected bg-primary/10 px-2 py-1.5 text-left text-label text-foreground'
                          : 'flex items-start gap-2 rounded-md border border-transparent px-2 py-1.5 text-left text-label text-muted-foreground hover:bg-muted hover:text-foreground'
                      }
                    >
                      <span className="mt-0.5 shrink-0 tabular-nums text-size-badge">
                        {position + 1}
                      </span>
                      <span className="min-w-0 flex-1 truncate">{slideTitleOf(slide)}</span>
                      {slide.blank || slide.copyOfIndex !== undefined ? (
                        <span className="mt-0.5 shrink-0 rounded bg-primary/10 px-1 text-size-badge text-foreground">
                          {slide.blank ? '新' : '副本'}
                        </span>
                      ) : modified ? (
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
                      第 {activeNumber} 张幻灯片
                    </div>
                    <span className="text-size-badge text-muted-foreground">
                      {active.blocks.length === 0 &&
                      active.tables.length === 0 &&
                      active.images.length === 0
                        ? '这张幻灯片没有可编辑内容'
                        : [
                            active.blocks.length > 0 ? `${active.blocks.length} 个文本框` : null,
                            active.tables.length > 0 ? `${active.tables.length} 个表格` : null,
                            active.images.length > 0 ? `${active.images.length} 张图片` : null,
                          ]
                            .filter(Boolean)
                            .join(' · ')}
                    </span>
                    {active.otherShapeCount > 0 ? (
                      <span className="text-size-badge text-muted-foreground">
                        · {active.otherShapeCount} 个其他元素保持不变
                      </span>
                    ) : null}
                    <div className="ml-auto flex items-center gap-1">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={chooseAddImage}
                        aria-label="插入图片"
                        data-testid="pptx-edit-add-image"
                        className="h-7 gap-1"
                      >
                        <ImagePlus className="h-3.5 w-3.5" />
                        插入图片
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={addTextBox}
                        aria-label="新增文本框"
                        data-testid="pptx-edit-add-textbox"
                        className="h-7 gap-1"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        新增文本框
                      </Button>
                    </div>
                  </div>

                  <div
                    className="rounded-md border border-border bg-background px-3 py-2 text-label text-muted-foreground"
                    data-testid={`pptx-edit-notes-card-${activeNumber}`}
                  >
                    <div className="mb-1.5 flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 text-label">
                        <span className="font-medium text-foreground">演讲备注</span>
                        {activeNotesModified ? (
                          <span className="rounded bg-primary/10 px-1.5 py-0.5 text-size-badge text-foreground">
                            已修改
                          </span>
                        ) : null}
                      </div>
                      {activeNotesModified ? (
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => setNotesDraft(active.key, active.notes ?? '')}
                          aria-label="恢复演讲备注原文"
                          data-testid="pptx-edit-notes-reset"
                          className="h-7 gap-1"
                        >
                          <RotateCcw className="h-3.5 w-3.5" />
                          恢复原文
                        </Button>
                      ) : null}
                    </div>
                    <Textarea
                      value={activeNotes}
                      onChange={(event) => setNotesDraft(active.key, event.target.value)}
                      rows={2}
                      aria-label={`${activeNumber} 页演讲备注`}
                      placeholder="为这张幻灯片补充演讲备注，换行可分段"
                      data-testid={`pptx-edit-notes-${activeNumber}`}
                      className="min-h-14 resize-y font-sans text-label leading-5"
                    />
                  </div>

                  {active.blocks.length === 0 &&
                  active.tables.length === 0 &&
                  active.images.length === 0 ? (
                    <div className="empty-state-center">
                      <FileText className="mr-2 h-5 w-5" />
                      这张幻灯片没有可编辑的文本框、表格或图片，可点击上方“新增文本框”或“插入图片”继续编辑。
                    </div>
                  ) : (
                    <>
                      {active.images.map((image) => {
                        const currentSrc = imageDrafts[image.id] ?? image.src
                        const boxDraft = imageBoxDrafts[image.id]
                        const box = boxDraft ?? image.box
                        const srcModified = !image.added && currentSrc !== image.patchSrc
                        const boxModified =
                          !image.added &&
                          boxDraft !== undefined &&
                          !sameBox(boxDraft, image.box)
                        const modified = srcModified || boxModified
                        return (
                          <div
                            key={image.id}
                            data-testid={`pptx-edit-image-${activeNumber}-${image.sourceIndex}`}
                            className="rounded-lg border border-border bg-background p-3"
                          >
                            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                              <div className="flex min-w-0 items-center gap-2 text-label">
                                <img
                                  src={currentSrc}
                                  alt={image.name}
                                  data-testid={`pptx-edit-image-preview-${activeNumber}-${image.sourceIndex}`}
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
                                    data-testid={`pptx-edit-image-reset-${activeNumber}-${image.sourceIndex}`}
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
                                  data-testid={`pptx-edit-image-replace-${activeNumber}-${image.sourceIndex}`}
                                  className="h-7 gap-1"
                                >
                                  替换图片
                                </Button>
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => deleteImage(image)}
                                  aria-label={`删除 ${image.name}`}
                                  data-testid={`pptx-edit-image-delete-${activeNumber}-${image.sourceIndex}`}
                                  className="h-7 w-7 p-0 text-muted-foreground hover:text-destructive"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </Button>
                              </div>
                            </div>
                            <div className="flex flex-wrap items-center gap-1.5 text-size-badge text-muted-foreground">
                              <span className="shrink-0 font-medium text-foreground">
                                位置与尺寸
                              </span>
                              {GEOMETRY_FIELDS.map((field) => (
                                <label
                                  key={field.key}
                                  title={`${field.aria}（占幻灯片百分比）`}
                                  className="inline-flex h-7 cursor-text items-center gap-1 rounded-md border border-border bg-background px-1.5 hover:bg-muted"
                                >
                                  <span>{field.label}</span>
                                  <input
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
                                    aria-label={`${image.name} ${field.aria}`}
                                    data-testid={`pptx-edit-image-geometry-${field.key}-${activeNumber}-${image.sourceIndex}`}
                                    className="h-5 w-10 bg-transparent text-right tabular-nums text-label text-foreground outline-none"
                                  />
                                  <span>%</span>
                                </label>
                              ))}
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
                        const modified = current !== block.text || styleModified || boxModified
                        const canAdjustBox = !active.blank || Boolean(block.added)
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
                                {block.added ? (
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
                                {modified ? (
                                  <Button
                                    variant="ghost"
                                    size="sm"
                                    onClick={() => resetBlock(block)}
                                    className="gap-1"
                                    aria-label={`恢复 ${block.name} 原文`}
                                  >
                                    <RotateCcw className="h-3.5 w-3.5" />
                                    {block.added ? '恢复默认' : '恢复原文'}
                                  </Button>
                                ) : null}
                                {canDeleteBlock ? (
                                  <Tooltip content="删除文本框">
                                    <Button
                                      variant="ghost"
                                      size="sm"
                                      onClick={() => deleteBlock(block)}
                                      aria-label={`删除 ${block.name}`}
                                      data-testid={`pptx-edit-delete-block-${activeNumber}-${block.sourceIndex}`}
                                      className="h-7 w-7 p-0 text-muted-foreground hover:text-destructive"
                                    >
                                      <Trash2 className="h-3.5 w-3.5" />
                                    </Button>
                                  </Tooltip>
                                ) : null}
                              </div>
                            </div>
                            <div className="mb-1.5 flex flex-wrap items-center gap-1">
                              <select
                                value={sizeValue}
                                onChange={(event) =>
                                  setBlockStyle(block, { fontSizePt: Number(event.target.value) })
                                }
                                aria-label={`${block.name} 字号`}
                                title="字号"
                                data-testid={`pptx-edit-fontsize-${activeNumber}-${block.sourceIndex}`}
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
                                data-testid={`pptx-edit-bold-${activeNumber}-${block.sourceIndex}`}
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
                                data-testid={`pptx-edit-italic-${activeNumber}-${block.sourceIndex}`}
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
                                data-testid={`pptx-edit-underline-${activeNumber}-${block.sourceIndex}`}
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
                                  data-testid={`pptx-edit-align-${item.value}-${activeNumber}-${block.sourceIndex}`}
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
                                  data-testid={`pptx-edit-color-${activeNumber}-${block.sourceIndex}`}
                                  className="h-4 w-4 cursor-pointer border-0 bg-transparent p-0"
                                />
                                字色
                              </label>
                            </div>
                            {canAdjustBox ? (
                              <div className="mb-2 flex flex-wrap items-center gap-1.5 text-size-badge text-muted-foreground">
                                <span className="shrink-0 font-medium text-foreground">
                                  位置与尺寸
                                </span>
                                {GEOMETRY_FIELDS.map((field) => (
                                  <label
                                    key={field.key}
                                    title={`${field.aria}（占幻灯片百分比）`}
                                    className="inline-flex h-7 cursor-text items-center gap-1 rounded-md border border-border bg-background px-1.5 hover:bg-muted"
                                  >
                                    <span>{field.label}</span>
                                    <input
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
                                      aria-label={`${block.name} ${field.aria}`}
                                      data-testid={`pptx-edit-geometry-${field.key}-${activeNumber}-${block.sourceIndex}`}
                                      className="h-5 w-10 bg-transparent text-right tabular-nums text-label text-foreground outline-none"
                                    />
                                    <span>%</span>
                                  </label>
                                ))}
                              </div>
                            ) : null}
                            <Textarea
                              value={current}
                              onChange={(event) => setDraft(block.id, event.target.value)}
                              rows={lines}
                              aria-label={`${activeNumber} 页 ${block.name} 文本`}
                              placeholder="输入文本框内容，换行可分段"
                              data-testid={`pptx-edit-textarea-${activeNumber}-${block.sourceIndex}`}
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
                            data-testid={`pptx-edit-table-${activeNumber}-${table.sourceIndex}`}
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
                                                aria-label={`${activeNumber} 页 ${table.name} ${cell.name}`}
                                                placeholder="输入内容"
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
