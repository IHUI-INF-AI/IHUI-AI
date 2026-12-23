// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { Loader2, Save, X } from 'lucide-react'
import { Button } from '@ihui/ui-react'
import { toast } from '@/components/common'
import { RichTextEditor, type RichTextEditorHandle } from '@/components/editor/RichTextEditor'
import { downloadBlob } from '@/lib/download'
import {
  extractDocxEditorSeed,
  parseEditorHtmlToParagraphs,
  patchDocxRichParagraphs,
  type DocxPatchReason,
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
    case 'not-docx':
    case 'no-document':
    case 'zip-failed':
      return '读取 Word 文件失败。'
    default:
      return '保存失败，请稍后重试。'
  }
}

/**
 * 统一办公系统的文档编辑面板：
 * 复用现成富文本工具栏（加粗/标题/列表/对齐/撤销重做等）+ 既有 docx 段落写回引擎，
 * 让双击打开的 Word 不再只能看，能直接改并导出编辑稿。
 */
export function DocEditPanel({ file, name, onClose, onSaved }: DocEditPanelProps) {
  const editorRef = React.useRef<RichTextEditorHandle | null>(null)
  const [html, setHtml] = React.useState('')
  const [originalBytes, setOriginalBytes] = React.useState<Uint8Array | null>(null)
  const [originalText, setOriginalText] = React.useState('')
  const [loading, setLoading] = React.useState(true)
  const [loadError, setLoadError] = React.useState('')
  const [saving, setSaving] = React.useState(false)

  React.useEffect(() => {
    let cancelled = false
    setLoading(true)
    setLoadError('')
    setHtml('')
    setOriginalBytes(null)
    setOriginalText('')
    void file
      .arrayBuffer()
      .then(async (buffer) => {
        const bytes = new Uint8Array(buffer)
        const seed = await extractDocxEditorSeed(bytes)
        if (cancelled) return
        if (seed.reason || !seed.html) {
          setLoadError(reasonText(seed.reason))
          return
        }
        setOriginalBytes(bytes)
        setOriginalText(seed.paragraphs.join('\n'))
        setHtml(seed.html)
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

  const save = async () => {
    if (!originalBytes || saving) return
    setSaving(true)
    try {
      const currentHtml = editorRef.current?.getHTML() ?? html
      const paragraphs = parseEditorHtmlToParagraphs(currentHtml)
      if (paragraphs.length === 0) {
        toast.error('文档内容为空，无法保存。')
        return
      }
      const result = await patchDocxRichParagraphs(originalBytes, originalText, paragraphs)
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
            支持字体、字号、文字颜色、背景高亮、标题、加粗、斜体、下划线、删除线、列表、引用、对齐、行距、段前段后间距、首行缩进、撤销重做；保存后导出为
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
