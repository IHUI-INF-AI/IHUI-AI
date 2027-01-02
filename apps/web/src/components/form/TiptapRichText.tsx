// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// @font-doc — 富文本正文标记按文档字体/字号属性保真渲染，不套界面字号档
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { useTranslations } from 'next-intl'
import { Extension, Mark, mergeAttributes } from '@tiptap/core'
import { useEditor, EditorContent } from '@tiptap/react'
import StarterKit from '@tiptap/starter-kit'
import Image from '@tiptap/extension-image'
import Placeholder from '@tiptap/extension-placeholder'
import TextAlign from '@tiptap/extension-text-align'
import { Table } from '@tiptap/extension-table'
import TableRow from '@tiptap/extension-table-row'
import TableHeader from '@tiptap/extension-table-header'
import TableCell from '@tiptap/extension-table-cell'
import { TiptapToolbar } from './TiptapToolbar'
import { RichTextEditorSkeleton } from '@/components/editor/RichTextEditorSkeleton'
import {
  RICH_TEXT_BODY_CLASS,
  RICH_TEXT_FRAME_CLASS,
  RICH_TEXT_PROSE_CLASS,
  type RichTextEditorVariant,
} from '@/components/editor/rich-text-theme'
import { cn } from '@/lib/utils'

const SuperscriptMark = Mark.create({
  name: 'superscript',
  excludes: 'subscript',
  parseHTML() {
    return [{ tag: 'sup' }]
  },
  renderHTML({ HTMLAttributes }) {
    return ['sup', mergeAttributes(HTMLAttributes), 0]
  },
})

const SubscriptMark = Mark.create({
  name: 'subscript',
  excludes: 'superscript',
  parseHTML() {
    return [{ tag: 'sub' }]
  },
  renderHTML({ HTMLAttributes }) {
    return ['sub', mergeAttributes(HTMLAttributes), 0]
  },
})

function parseInlinePt(raw: string): number | null {
  const match = /^([0-9.]+)\s*(pt|px)?$/i.exec(raw.trim())
  if (!match) return null
  const value = Number(match[1])
  if (!Number.isFinite(value) || value < 0) return null
  const pt = match[2]?.toLowerCase() === 'px' ? value * 0.75 : value
  return Math.round(pt * 10) / 10
}

function toHexColor(raw: string): string | null {
  const value = raw.trim()
  const hex = /^#?([0-9a-f]{6})$/i.exec(value)
  if (hex) return `#${hex[1]!.toUpperCase()}`
  const short = /^#?([0-9a-f]{3})$/i.exec(value)
  if (short) {
    const [r, g, b] = short[1]!.split('')
    return `#${r}${r}${g}${g}${b}${b}`.toUpperCase()
  }
  const rgb = /^rgba?\(\s*([0-9.]+)\s*,\s*([0-9.]+)\s*,\s*([0-9.]+)/i.exec(value)
  if (!rgb) return null
  const channel = (part: string) =>
    Math.max(0, Math.min(255, Math.round(Number(part))))
      .toString(16)
      .padStart(2, '0')
  return `#${channel(rgb[1]!)}${channel(rgb[2]!)}${channel(rgb[3]!)}`.toUpperCase()
}

function firstCssFont(raw: string): string | null {
  const first = raw.split(',')[0]?.replace(/['"]/g, '').trim()
  if (!first) return null
  const generic = new Set(['serif', 'sans-serif', 'monospace', 'cursive', 'fantasy', 'system-ui'])
  return generic.has(first.toLowerCase()) ? null : first
}

/** 文档字符样式：字体、字号、文字颜色、高亮底色，统一输出为内联 span 样式供 Word 写回解析。 */
const DocxTextStyleMark = Mark.create({
  name: 'docxTextStyle',
  addAttributes() {
    return {
      fontFamily: {
        default: null,
        parseHTML: (element) => firstCssFont(element.style.fontFamily),
        renderHTML: () => ({}),
      },
      fontSize: {
        default: null,
        parseHTML: (element) => element.style.fontSize || null,
        renderHTML: () => ({}),
      },
      color: {
        default: null,
        parseHTML: (element) => toHexColor(element.style.color),
        renderHTML: () => ({}),
      },
      highlight: {
        default: null,
        parseHTML: (element) => toHexColor(element.style.backgroundColor),
        renderHTML: () => ({}),
      },
    }
  },
  parseHTML() {
    return [
      {
        tag: 'span[style]',
        getAttrs: (element) => {
          const style = (element as HTMLElement).style
          return style.fontFamily || style.fontSize || style.color || style.backgroundColor
            ? null
            : false
        },
      },
    ]
  },
  renderHTML({ mark }) {
    const attrs = mark.attrs as Record<string, unknown>
    const styles: string[] = []
    if (hasValue(attrs.fontFamily)) {
      const family = String(attrs.fontFamily)
      styles.push(`font-family:${/\s/.test(family) ? `'${family.replace(/'/g, "\\'")}'` : family}`)
    }
    if (hasValue(attrs.fontSize)) styles.push(`font-size:${attrs.fontSize}`)
    if (hasValue(attrs.color)) styles.push(`color:${attrs.color}`)
    if (hasValue(attrs.highlight)) {
      styles.push(`background-color:${attrs.highlight}`)
    }
    return styles.length > 0 ? ['span', { style: styles.join(';') }, 0] : ['span', 0]
  },
})

function hasValue(value: unknown): boolean {
  return value !== null && value !== undefined
}

/** 文档段落排版：行距、段前段后、首行缩进，读写与 Word 写回引擎共用同一套内联样式。 */
const DocxParagraphFormat = Extension.create({
  name: 'docxParagraphFormat',
  addGlobalAttributes() {
    return [
      {
        types: ['paragraph', 'heading'],
        attributes: {
          lineHeight: {
            default: null,
            parseHTML: (element) => {
              const value = Number(element.style.lineHeight)
              return Number.isFinite(value) && value > 0 ? Math.round(value * 100) / 100 : null
            },
            renderHTML: (attributes) =>
              hasValue(attributes.lineHeight)
                ? { style: `line-height:${attributes.lineHeight}` }
                : {},
          },
          spaceBefore: {
            default: null,
            parseHTML: (element) => parseInlinePt(element.style.marginTop),
            renderHTML: (attributes) =>
              hasValue(attributes.spaceBefore)
                ? { style: `margin-top:${attributes.spaceBefore}pt` }
                : {},
          },
          spaceAfter: {
            default: null,
            parseHTML: (element) => parseInlinePt(element.style.marginBottom),
            renderHTML: (attributes) =>
              hasValue(attributes.spaceAfter)
                ? { style: `margin-bottom:${attributes.spaceAfter}pt` }
                : {},
          },
          firstLineIndent: {
            default: null,
            parseHTML: (element) => {
              const match = /^([0-9.]+)\s*em$/i.exec(element.style.textIndent.trim())
              if (!match) return null
              const value = Number(match[1])
              return Number.isFinite(value) && value >= 0 ? value : null
            },
            renderHTML: (attributes) =>
              hasValue(attributes.firstLineIndent)
                ? { style: `text-indent:${attributes.firstLineIndent}em` }
                : {},
          },
          pageBreakBefore: {
            default: null,
            parseHTML: (element) =>
              element.style.breakBefore === 'page' ||
              element.getAttribute('data-page-break-before') === 'true'
                ? true
                : null,
            renderHTML: (attributes) =>
              attributes.pageBreakBefore ? { style: 'break-before:page' } : {},
          },
        },
      },
    ]
  },
})

export interface TiptapTextSelection {
  from: number
  to: number
  text: string
}

export interface TiptapTextMatch {
  from: number
  to: number
  text: string
}

export interface TiptapEditorHandle {
  getHTML: () => string
  focus: () => void
  /** 读取当前正文选区；没有选区或只选中空白时返回 null。 */
  getTextSelection: () => TiptapTextSelection | null
  /** 用纯文本替换指定区间；区间内容与 expected 不一致时拒绝替换，避免异步结果覆盖错位。 */
  replaceTextRange: (from: number, to: number, expected: string, text: string) => boolean
  /** 在每个文本块内枚举匹配项（不跨段落），返回文档偏移区间。 */
  findMatches: (needle: string, matchCase?: boolean) => ReadonlyArray<TiptapTextMatch>
  /** 选中指定文档区间并滚动到可视区；区间非法时返回 false。 */
  selectRange: (from: number, to: number) => boolean
}

function escapeTextForEditor(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/\r\n?/g, '\n')
    .replace(/\n/g, '<br />')
}

interface TiptapRichTextProps {
  value?: string
  onChange?: (html: string) => void
  placeholder?: string
  editable?: boolean
  className?: string
  variant?: RichTextEditorVariant
  id?: string
  ariaLabel?: string
  /** 文档写回模式：隐藏当前写回引擎还不支持的表格/图片/链接/代码块工具，避免“看着能点、保存丢失”。 */
  docxMode?: boolean
  /** Markdown 发布模式：隐藏 Markdown 语法无法表达的文本修饰，避免所见与发布结果不一致。 */
  markdownMode?: boolean
}

export const TiptapRichText = React.memo(
  React.forwardRef<TiptapEditorHandle, TiptapRichTextProps>(function TiptapRichText(
    {
      value,
      onChange,
      placeholder,
      editable = true,
      className,
      variant = 'form',
      id,
      ariaLabel,
      docxMode = false,
      markdownMode = false,
    },
    ref,
  ) {
    const t = useTranslations('common')
    const onChangeRef = React.useRef(onChange)
    onChangeRef.current = onChange
    const lastHtmlRef = React.useRef(value ?? '')

    const editor = useEditor({
      extensions: [
        // v3: StarterKit 已内置 link/underline,直接在其配置里扩展,避免重复注册同名扩展。
        // §4 禁止 <hr>:StarterKit 默认带 HorizontalRule,粘贴 ---/<hr> 会在编辑器里生成横线;
        // 关闭该扩展,分隔改段落间距。
        StarterKit.configure({ horizontalRule: false, link: { openOnClick: false } }),
        SuperscriptMark,
        SubscriptMark,
        DocxParagraphFormat,
        DocxTextStyleMark,
        Image,
        Placeholder.configure({ placeholder: placeholder || t('richTextPlaceholder') }),
        TextAlign.configure({ types: ['heading', 'paragraph'] }),
        Table.configure({ resizable: true }),
        TableRow,
        TableHeader,
        TableCell,
      ],
      content: value || '',
      editable,
      editorProps: {
        attributes: {
          ...(id ? { id } : {}),
          role: 'textbox',
          'aria-multiline': 'true',
          'aria-label': ariaLabel || placeholder || t('richTextAria'),
        },
      },
      // v3: shouldRerenderOnTransaction 默认 false 会导致 toolbar 不刷新;开启保证按钮 active 状态实时更新
      // v2: 默认 true,显式设置无副作用
      shouldRerenderOnTransaction: true,
      // v3/v2: Next.js SSR 需关闭立即渲染,避免 hydration mismatch
      immediatelyRender: false,
      onUpdate: ({ editor }) => {
        const html = editor.getHTML()
        if (html === lastHtmlRef.current) return
        lastHtmlRef.current = html
        onChangeRef.current?.(html)
      },
    })

    React.useImperativeHandle(
      ref,
      () => ({
        getHTML: () => editor?.getHTML() ?? '',
        focus: () => editor?.commands.focus(),
        getTextSelection: () => {
          if (!editor) return null
          const { from, to } = editor.state.selection
          if (from === to) return null
          const text = editor.state.doc.textBetween(from, to, '\n', '\n')
          if (!text.trim()) return null
          return { from, to, text }
        },
        replaceTextRange: (from, to, expected, text) => {
          if (!editor) return false
          const docSize = editor.state.doc.content.size
          if (from < 0 || to > docSize || from >= to) return false
          if (editor.state.doc.textBetween(from, to, '\n', '\n') !== expected) return false
          return editor
            .chain()
            .focus()
            .insertContentAt({ from, to }, escapeTextForEditor(text))
            .run()
        },
        findMatches: (needle, matchCase) => {
          if (!editor || !needle) return []
          const matches: TiptapTextMatch[] = []
          const target = matchCase ? needle : needle.toLowerCase()
          const segments: Array<{ text: string; startPos: number; endPos: number }> = []
          let combined = ''
          editor.state.doc.descendants((node, pos) => {
            if (!node.isTextblock) return true
            const text = node.textContent
            if (!text) return false
            segments.push({ text, startPos: pos + 1, endPos: pos + 1 + text.length })
            combined += text
            return false
          })
          const posOf = (offset: number, end: boolean): number => {
            let acc = 0
            for (const seg of segments) {
              const segEnd = acc + seg.text.length
              if (offset < segEnd) return seg.startPos + (offset - acc) + (end ? 1 : 0)
              if (offset === segEnd && end) return seg.endPos
              acc = segEnd
            }
            return segments[segments.length - 1]?.endPos ?? 0
          }
          const haystack = matchCase ? combined : combined.toLowerCase()
          let cursor = haystack.indexOf(target)
          while (cursor >= 0) {
            matches.push({
              from: posOf(cursor, false),
              to: posOf(cursor + needle.length - 1, true),
              text: combined.slice(cursor, cursor + needle.length),
            })
            cursor = haystack.indexOf(target, cursor + needle.length)
          }
          return matches
        },
        selectRange: (from, to) => {
          if (!editor) return false
          const docSize = editor.state.doc.content.size
          if (from < 0 || to > docSize || from > to) return false
          editor.chain().focus().setTextSelection({ from, to }).scrollIntoView().run()
          return true
        },
      }),
      [editor],
    )

    React.useEffect(() => {
      if (editor && value !== undefined) {
        lastHtmlRef.current = value
        if (editor.getHTML() !== value) {
          editor.commands.setContent(value, { emitUpdate: false })
        }
      }
    }, [value, editor])

    React.useEffect(() => {
      if (editor) editor.setEditable(editable)
    }, [editable, editor])

    if (!editor) return <RichTextEditorSkeleton variant={variant} className={className} />

    return (
      <div className={cn('overflow-hidden', RICH_TEXT_FRAME_CLASS[variant], className)}>
        <TiptapToolbar editor={editor} docxMode={docxMode} markdownMode={markdownMode} />
        <EditorContent
          editor={editor}
          className={cn(RICH_TEXT_PROSE_CLASS, 'dark:prose-invert', RICH_TEXT_BODY_CLASS[variant])}
        />
      </div>
    )
  }),
)

export default TiptapRichText
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
