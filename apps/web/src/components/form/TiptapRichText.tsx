// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { useTranslations } from 'next-intl'
import { Mark, mergeAttributes } from '@tiptap/core'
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

export interface TiptapEditorHandle {
  getHTML: () => string
  focus: () => void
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
