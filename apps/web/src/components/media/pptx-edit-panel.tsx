// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { FileText, Loader2, RotateCcw, Save, X } from 'lucide-react'
import { Button, Textarea } from '@ihui/ui-react'
import { toast } from '@/components/common'
import { downloadBlob } from '@/lib/download'
import {
  extractPptxEditorSeed,
  patchPptxText,
  type PptxEditorSeed,
  type PptxEditorReason,
  type PptxEditableTextBlock,
  type PptxPatchReason,
  type PptxTextEdit,
} from '@/lib/pptx-revision'

const PPTX_MIME = 'application/vnd.openxmlformats-officedocument.presentationml.presentation'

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
    case 'xml-failed':
      return '读取幻灯片内容失败，暂时无法写回。'
    default:
      return '保存失败，请稍后重试。'
  }
}

function parseBlockKey(id: string): { slideIndex: number; sourceIndex: number } | null {
  const [slideRaw, sourceRaw] = id.split(':')
  const slideIndex = Number(slideRaw)
  const sourceIndex = Number(sourceRaw)
  if (!Number.isInteger(slideIndex) || !Number.isInteger(sourceIndex)) return null
  return { slideIndex, sourceIndex }
}

/**
 * 统一办公系统的演示文稿编辑面板：按幻灯片修改文本框内容并写回 .pptx，
 * 保留原文件的图片、表格、版式与文本样式，导出为编辑稿而不覆盖原文件。
 */
export function PptxEditPanel({ file, name, onClose, onSaved }: PptxEditPanelProps) {
  const [seed, setSeed] = React.useState<PptxEditorSeed | null>(null)
  const [originalBytes, setOriginalBytes] = React.useState<ArrayBuffer | null>(null)
  const [drafts, setDrafts] = React.useState<Record<string, string>>({})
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

  const changedBlocks = React.useMemo(() => {
    if (!seed) return 0
    let count = 0
    for (const slide of seed.slides) {
      for (const block of slide.blocks) {
        if ((drafts[block.id] ?? block.text) !== block.text) count += 1
      }
    }
    return count
  }, [drafts, seed])

  const setBlockText = (block: PptxEditableTextBlock, text: string) => {
    setDrafts((prev) => ({ ...prev, [block.id]: text }))
  }

  const resetBlock = (block: PptxEditableTextBlock) => {
    setDrafts((prev) => {
      const next = { ...prev }
      delete next[block.id]
      return next
    })
  }

  const save = async () => {
    if (!originalBytes || !seed || saving) return
    const edits: PptxTextEdit[] = []
    for (const slide of seed.slides) {
      for (const block of slide.blocks) {
        const text = drafts[block.id] ?? block.text
        if (text !== block.text) {
          const target = parseBlockKey(block.id)
          if (!target) continue
          edits.push({ slideIndex: target.slideIndex, sourceIndex: target.sourceIndex, text })
        }
      }
    }
    if (edits.length === 0) {
      toast.error('还没有修改任何文本。')
      return
    }
    setSaving(true)
    try {
      const result = await patchPptxText(originalBytes, edits)
      if (!result.bytes) {
        toast.error(patchReasonText(result.reason))
        return
      }
      const copy = new Uint8Array(result.bytes.byteLength)
      copy.set(result.bytes)
      const output = new Blob([copy], { type: PPTX_MIME })
      const outputName = editedFileName(name)
      downloadBlob(output, outputName, { revokeDelayMs: 30_000 })
      toast.success(`已生成编辑稿：${outputName}（修改 ${edits.length} 处文本）`)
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
            按幻灯片修改文本框内容，保存后导出为 PPT
            编辑稿，原文件不被覆盖；图片、表格与版式保持不变。
          </span>
          {changedBlocks > 0 ? (
            <span className="ml-2 rounded bg-primary/10 px-1.5 py-0.5 text-size-badge text-foreground">
              已修改 {changedBlocks} 处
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
            disabled={loading || saving || !!loadError || changedBlocks === 0}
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
                  const modified = slide.blocks.some(
                    (block) => (drafts[block.id] ?? block.text) !== block.text,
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
                      {active.blocks.length > 0
                        ? `${active.blocks.length} 个文本框`
                        : '这张幻灯片没有可编辑文本'}
                    </span>
                    {active.otherShapeCount > 0 ? (
                      <span className="text-size-badge text-muted-foreground">
                        · {active.otherShapeCount} 个图片/表格等元素保持不变
                      </span>
                    ) : null}
                  </div>

                  {active.notes ? (
                    <div className="rounded-md border border-border bg-background px-3 py-2 text-label text-muted-foreground">
                      <span className="mr-1.5 font-medium text-foreground">演讲备注</span>
                      {active.notes}
                    </div>
                  ) : null}

                  {active.blocks.length === 0 ? (
                    <div className="empty-state-center">
                      <FileText className="mr-2 h-5 w-5" />
                      这张幻灯片没有文本框，切到其他幻灯片继续编辑。
                    </div>
                  ) : (
                    active.blocks.map((block) => {
                      const current = drafts[block.id] ?? block.text
                      const modified = current !== block.text
                      const lines = Math.min(12, Math.max(2, current.split('\n').length + 1))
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
                          <Textarea
                            value={current}
                            onChange={(event) => setBlockText(block, event.target.value)}
                            rows={lines}
                            aria-label={`${active.index} 页 ${block.name} 文本`}
                            placeholder="输入文本框内容，换行可分段"
                            data-testid={`pptx-edit-textarea-${block.slideIndex}-${block.sourceIndex}`}
                            className="min-h-20 resize-y font-sans text-body leading-6"
                          />
                        </div>
                      )
                    })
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
