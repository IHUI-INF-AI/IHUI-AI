// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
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
import { cn } from '@/lib/utils'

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
  /** 文档写回模式：隐藏当前写回引擎还不支持的表格/图片/链接/代码块工具，避免“看着能点、保存丢失”。 */
  docxMode?: boolean
}

export const TiptapRichText = React.memo(
  React.forwardRef<TiptapEditorHandle, TiptapRichTextProps>(function TiptapRichText(
    { value, onChange, placeholder, editable = true, className, docxMode = false },
    ref,
  ) {
    const onChangeRef = React.useRef(onChange)
    onChangeRef.current = onChange
    const lastHtmlRef = React.useRef(value ?? '')

    const editor = useEditor({
      extensions: [
        // v3: StarterKit 已内置 link/underline,直接在其配置里扩展,避免重复注册同名扩展。
        // §4 禁止 <hr>:StarterKit 默认带 HorizontalRule,粘贴 ---/<hr> 会在编辑器里生成横线;
        // 关闭该扩展,分隔改段落间距。
        StarterKit.configure({ horizontalRule: false, link: { openOnClick: false } }),
        Image,
        Placeholder.configure({ placeholder: placeholder || '请输入内容...' }),
        TextAlign.configure({ types: ['heading', 'paragraph'] }),
        Table.configure({ resizable: true }),
        TableRow,
        TableHeader,
        TableCell,
      ],
      content: value || '',
      editable,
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

    if (!editor)
      return (
        <div className={cn('overflow-hidden rounded-lg border border-line-container', className)} />
      )

    return (
      <div className={cn('overflow-hidden rounded-lg border border-line-container', className)}>
        <TiptapToolbar editor={editor} docxMode={docxMode} />
        <EditorContent
          editor={editor}
          className="prose prose-sm dark:prose-invert max-w-none [&_.tiptap]:min-h-[200px] [&_.tiptap]:p-3 [&_.tiptap]:outline-none [&_img]:max-w-full [&_img]:rounded-md [&_.tableWrapper]:overflow-x-auto [&_.tableWrapper]:my-4 [&_table]:border-collapse [&_table]:w-full [&_table]:text-body [&_th]:border [&_th]:border-line-container [&_th]:bg-muted/60 [&_th]:px-2 [&_th]:py-1 [&_th]:text-left [&_th]:font-semibold [&_td]:border [&_td]:border-line-container [&_td]:px-2 [&_td]:py-1 [&_.column-resize-handle]:absolute [&_.column-resize-handle]:right-0 [&_.column-resize-handle]:top-2 [&_.column-resize-handle]:bottom-2 [&_.column-resize-handle]:w-0.5 [&_.column-resize-handle]:bg-primary/40 [&_.column-resize-handle]:pointer-events-none [&_.selectedCell]:relative [&_.selectedCell]:after:absolute [&_.selectedCell]:after:inset-0 [&_.selectedCell]:after:bg-primary/15 [&_.selectedCell]:after:content-['']"
        />
      </div>
    )
  }),
)

export default TiptapRichText
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
