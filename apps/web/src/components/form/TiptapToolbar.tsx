// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { type Editor } from '@tiptap/react'
import { useTranslations } from 'next-intl'
import { chunkUpload } from '@/lib/file-utils'
import { usePrompt } from '@/hooks/use-confirm'
import {
  Bold,
  Italic,
  Underline as UnderlineIcon,
  Strikethrough,
  Heading1,
  Heading2,
  Heading3,
  List,
  ListOrdered,
  Quote,
  Code,
  Link as LinkIcon,
  Image as ImageIcon,
  AlignLeft,
  AlignCenter,
  AlignRight,
  Undo,
  Redo,
  Table as TableIcon,
  Minus,
  Trash2,
  Rows3,
  Columns3,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { Tooltip } from '@/components/feedback'

const TOOL_BTN =
  'inline-flex h-8 w-8 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-foreground disabled:opacity-40'

function ToolbarBtn({
  icon: Icon,
  onClick,
  active,
  title,
  disabled,
}: {
  icon: React.FC<{ className?: string }>
  onClick: () => void
  active?: boolean
  title: string
  disabled?: boolean
}) {
  return (
    <Tooltip content={title}>
      <button
        type="button"
        onClick={onClick}
        disabled={disabled}
        aria-label={title}
        className={cn(TOOL_BTN, active && 'bg-primary/10 text-primary')}
      >
        <Icon className="h-4 w-4" />
      </button>
    </Tooltip>
  )
}

const Sep = () => <span className="w-2 shrink-0" aria-hidden />

export function TiptapToolbar({
  editor,
  docxMode = false,
}: {
  editor: Editor
  docxMode?: boolean
}) {
  const t = useTranslations('editor.toolbar')
  const { prompt, PromptDialogRenderer } = usePrompt()
  const inTable = editor.isActive('table')

  const handleSetLink = async () => {
    const url = await prompt({ title: t('linkPrompt'), defaultValue: 'https://' })
    if (url === null) return
    if (url === '') {
      editor.chain().focus().extendMarkRange('link').unsetLink().run()
      return
    }
    editor.chain().focus().extendMarkRange('link').setLink({ href: url }).run()
  }

  const handleSetImage = async () => {
    const input = document.createElement('input')
    input.type = 'file'
    input.accept = 'image/*'
    input.onchange = async () => {
      const file = input.files?.[0]
      if (!file) return
      try {
        // 2026-09-09 0-5 迁移:chunkUpload 签名去掉死端点参数(原 /api/upload/chunk 后端不存在)
        const result = await chunkUpload(file)
        editor.chain().focus().setImage({ src: result.url }).run()
      } catch {
        const fallbackUrl = await prompt({
          title: t('imageUploadFailedPrompt'),
          defaultValue: 'https://',
        })
        if (fallbackUrl) editor.chain().focus().setImage({ src: fallbackUrl }).run()
      }
    }
    input.click()
  }
  return (
    <>
      <div className="flex flex-wrap items-center gap-1 bg-muted/30 p-2">
        <ToolbarBtn
          icon={Bold}
          title={t('bold')}
          onClick={() => editor.chain().focus().toggleBold().run()}
          active={editor.isActive('bold')}
        />
        <ToolbarBtn
          icon={Italic}
          title={t('italic')}
          onClick={() => editor.chain().focus().toggleItalic().run()}
          active={editor.isActive('italic')}
        />
        <ToolbarBtn
          icon={UnderlineIcon}
          title={t('underline')}
          onClick={() => editor.chain().focus().toggleUnderline().run()}
          active={editor.isActive('underline')}
        />
        <ToolbarBtn
          icon={Strikethrough}
          title={t('strikethrough')}
          onClick={() => editor.chain().focus().toggleStrike().run()}
          active={editor.isActive('strike')}
        />
        <Sep />
        <ToolbarBtn
          icon={Heading1}
          title={t('heading1')}
          onClick={() => editor.chain().focus().toggleHeading({ level: 1 }).run()}
          active={editor.isActive('heading', { level: 1 })}
        />
        <ToolbarBtn
          icon={Heading2}
          title={t('heading2')}
          onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()}
          active={editor.isActive('heading', { level: 2 })}
        />
        <ToolbarBtn
          icon={Heading3}
          title={t('heading3')}
          onClick={() => editor.chain().focus().toggleHeading({ level: 3 }).run()}
          active={editor.isActive('heading', { level: 3 })}
        />
        <Sep />
        <ToolbarBtn
          icon={List}
          title={t('bulletList')}
          onClick={() => editor.chain().focus().toggleBulletList().run()}
          active={editor.isActive('bulletList')}
        />
        <ToolbarBtn
          icon={ListOrdered}
          title={t('orderedList')}
          onClick={() => editor.chain().focus().toggleOrderedList().run()}
          active={editor.isActive('orderedList')}
        />
        <Sep />
        <ToolbarBtn
          icon={Quote}
          title={t('quote')}
          onClick={() => editor.chain().focus().toggleBlockquote().run()}
          active={editor.isActive('blockquote')}
        />
        {!docxMode ? (
          <>
            <ToolbarBtn
              icon={Code}
              title={t('codeBlock')}
              onClick={() => editor.chain().focus().toggleCodeBlock().run()}
              active={editor.isActive('codeBlock')}
            />
            <Sep />
            <ToolbarBtn
              icon={LinkIcon}
              title={t('link')}
              onClick={() => void handleSetLink()}
              active={editor.isActive('link')}
            />
            <ToolbarBtn icon={ImageIcon} title={t('image')} onClick={() => void handleSetImage()} />
          </>
        ) : null}
        <Sep />
        <ToolbarBtn
          icon={AlignLeft}
          title={t('alignLeft')}
          onClick={() => editor.chain().focus().setTextAlign('left').run()}
          active={editor.isActive({ textAlign: 'left' })}
        />
        <ToolbarBtn
          icon={AlignCenter}
          title={t('alignCenter')}
          onClick={() => editor.chain().focus().setTextAlign('center').run()}
          active={editor.isActive({ textAlign: 'center' })}
        />
        <ToolbarBtn
          icon={AlignRight}
          title={t('alignRight')}
          onClick={() => editor.chain().focus().setTextAlign('right').run()}
          active={editor.isActive({ textAlign: 'right' })}
        />
        {!docxMode ? (
          <>
            <Sep />
            <ToolbarBtn
              icon={TableIcon}
              title={t('insertTable')}
              onClick={() =>
                editor.chain().focus().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run()
              }
              active={inTable}
            />
            <ToolbarBtn
              icon={Rows3}
              title={t('addRow')}
              onClick={() => editor.chain().focus().addRowAfter().run()}
              disabled={!inTable}
            />
            <ToolbarBtn
              icon={Columns3}
              title={t('addColumn')}
              onClick={() => editor.chain().focus().addColumnAfter().run()}
              disabled={!inTable}
            />
            <ToolbarBtn
              icon={Minus}
              title={t('deleteRow')}
              onClick={() => editor.chain().focus().deleteRow().run()}
              disabled={!inTable}
            />
            <ToolbarBtn
              icon={Minus}
              title={t('deleteColumn')}
              onClick={() => editor.chain().focus().deleteColumn().run()}
              disabled={!inTable}
            />
            <ToolbarBtn
              icon={Trash2}
              title={t('deleteTable')}
              onClick={() => editor.chain().focus().deleteTable().run()}
              disabled={!inTable}
            />
          </>
        ) : null}
        <Sep />
        <ToolbarBtn
          icon={Undo}
          title={t('undo')}
          onClick={() => editor.chain().focus().undo().run()}
          disabled={!editor.can().undo()}
        />
        <ToolbarBtn
          icon={Redo}
          title={t('redo')}
          onClick={() => editor.chain().focus().redo().run()}
          disabled={!editor.can().redo()}
        />
      </div>
      <PromptDialogRenderer />
    </>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
