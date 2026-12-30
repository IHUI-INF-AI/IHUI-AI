// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { Link as LinkIcon } from '@/components/icons/lucide-safe'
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
  Superscript,
  Subscript,
  Heading1,
  Heading2,
  Heading3,
  List,
  ListOrdered,
  Quote,
  Code,
  Image as ImageIcon,
  AlignLeft,
  AlignCenter,
  AlignRight,
  AlignJustify,
  Undo,
  Redo,
  Table as TableIcon,
  Minus,
  Trash2,
  Rows3,
  Columns3,
  Code2,
  Eraser,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { Input, Button, NativeSelect } from '@ihui/ui-react'
import { Tooltip } from '@/components/feedback'
import { RICH_TEXT_TOOLBAR_CLASS } from '@/components/editor/rich-text-theme'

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
      <span className="inline-flex">
        <Button
          type="button"
          variant="icon-muted"
          size="icon"
          onClick={onClick}
          disabled={disabled}
          aria-label={title}
          aria-pressed={active}
          className={cn(
            active && 'bg-primary/10 text-primary hover:bg-primary/10 hover:text-primary',
          )}
        >
          <Icon className="h-4 w-4" />
        </Button>
      </span>
    </Tooltip>
  )
}

const Sep = () => <span className="w-2 shrink-0" aria-hidden />

export function TiptapToolbar({
  editor,
  docxMode = false,
  markdownMode = false,
}: {
  editor: Editor
  docxMode?: boolean
  markdownMode?: boolean
}) {
  const t = useTranslations('editor.toolbar')
  const { prompt, PromptDialogRenderer } = usePrompt()
  const inTable = editor.isActive('table')
  const blockAttrs = editor.isActive('heading')
    ? editor.getAttributes('heading')
    : editor.getAttributes('paragraph')
  const setBlockAttr = (
    name: 'lineHeight' | 'spaceBefore' | 'spaceAfter' | 'firstLineIndent',
    raw: string,
  ) => {
    const value = raw === '' ? null : Number(raw)
    editor
      .chain()
      .focus()
      .updateAttributes('paragraph', { [name]: value })
      .updateAttributes('heading', { [name]: value })
      .run()
  }
  const pageBreakBefore = Boolean(blockAttrs.pageBreakBefore)
  const togglePageBreakBefore = () => {
    const value = !pageBreakBefore
    editor
      .chain()
      .focus()
      .updateAttributes('paragraph', { pageBreakBefore: value ? true : null })
      .updateAttributes('heading', { pageBreakBefore: value ? true : null })
      .run()
  }
  const textStyleAttrs = editor.getAttributes('docxTextStyle')
  const applyTextStyle = (patch: Record<string, string | null>) => {
    const current = editor.getAttributes('docxTextStyle') as Record<string, unknown>
    const next: Record<string, string> = {}
    for (const key of ['fontFamily', 'fontSize', 'color', 'highlight']) {
      const value = key in patch ? patch[key] : current[key]
      if (typeof value === 'string' && value) next[key] = value
    }
    if (Object.keys(next).length === 0) editor.chain().focus().unsetMark('docxTextStyle').run()
    else editor.chain().focus().setMark('docxTextStyle', next).run()
  }
  const docxFontSelects = [
    {
      name: 'fontFamily' as const,
      label: t('fontFamily'),
      options: ['宋体', '黑体', '微软雅黑', '楷体', '仿宋', 'Arial', 'Times New Roman'],
    },
    {
      name: 'fontSize' as const,
      label: t('fontSize'),
      options: ['10.5pt', '12pt', '14pt', '16pt', '18pt', '22pt', '24pt', '36pt', '48pt'],
    },
  ]
  const docxFormatSelects = [
    {
      name: 'lineHeight' as const,
      label: t('lineSpacing'),
      options: ['1', '1.15', '1.5', '2'],
      unit: t('timesUnit'),
    },
    {
      name: 'spaceBefore' as const,
      label: t('spacingBefore'),
      options: ['0', '6', '12', '18', '24'],
      unit: t('ptUnit'),
    },
    {
      name: 'spaceAfter' as const,
      label: t('spacingAfter'),
      options: ['0', '6', '12', '18', '24'],
      unit: t('ptUnit'),
    },
    {
      name: 'firstLineIndent' as const,
      label: t('firstLineIndent'),
      options: ['0', '1', '2'],
      unit: t('charUnit'),
    },
  ]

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
      <div className={RICH_TEXT_TOOLBAR_CLASS}>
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
        {!markdownMode ? (
          <>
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
            <ToolbarBtn
              icon={Superscript}
              title={t('superscript')}
              onClick={() => editor.chain().focus().toggleMark('superscript').run()}
              active={editor.isActive('superscript')}
            />
            <ToolbarBtn
              icon={Subscript}
              title={t('subscript')}
              onClick={() => editor.chain().focus().toggleMark('subscript').run()}
              active={editor.isActive('subscript')}
            />
          </>
        ) : null}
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
              icon={Code2}
              title={t('inlineCode')}
              onClick={() => editor.chain().focus().toggleCode().run()}
              active={editor.isActive('code')}
            />
            <ToolbarBtn
              icon={Code}
              title={t('codeBlock')}
              onClick={() => editor.chain().focus().toggleCodeBlock().run()}
              active={editor.isActive('codeBlock')}
            />
            <Sep />
            <ToolbarBtn icon={ImageIcon} title={t('image')} onClick={() => void handleSetImage()} />
          </>
        ) : null}
        {!markdownMode ? (
          <>
            <Sep />
            <ToolbarBtn
              icon={LinkIcon}
              title={t('link')}
              onClick={() => void handleSetLink()}
              active={editor.isActive('link')}
            />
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
            <ToolbarBtn
              icon={AlignJustify}
              title={t('alignJustify')}
              onClick={() => editor.chain().focus().setTextAlign('justify').run()}
              active={editor.isActive({ textAlign: 'justify' })}
            />
          </>
        ) : null}
        {docxMode ? (
          <>
            <Sep />
            {docxFontSelects.map((item) => {
              const raw = textStyleAttrs[item.name]
              const current = raw === null || raw === undefined ? '' : String(raw)
              const options = item.options.includes(current)
                ? item.options
                : [...item.options, current]
              return (
                <NativeSelect
                  key={item.name}
                  aria-label={item.label}
                  data-tooltip={item.label}
                  value={current}
                  onChange={(event) => applyTextStyle({ [item.name]: event.target.value || null })}
                  className="font-[weight:inherit] h-8 max-w-[9.5rem] rounded-md border border-line-container bg-background px-1.5 text-label text-foreground outline-none focus-visible:border-line-focus"
                >
                  <option value="">{`${item.label}：${t('optionDefault')}`}</option>
                  {options.map((value) => (
                    <option key={value} value={value}>
                      {`${item.label} ${value}`}
                    </option>
                  ))}
                </NativeSelect>
              )
            })}
            <label className="font-[weight:inherit] inline-flex h-8 items-center gap-1 rounded-md border border-line-container bg-background px-1.5 text-label text-foreground">
              <span>{t('textColor')}</span>
              <Input
                type="color"
                value={typeof textStyleAttrs.color === 'string' ? textStyleAttrs.color : '#111827'}
                onChange={(event) => applyTextStyle({ color: event.target.value.toUpperCase() })}
                aria-label={t('textColor')}
                className="inline-block h-5 w-6 cursor-pointer rounded-none border-0 bg-transparent p-0 shadow-none"
              />
              {textStyleAttrs.color ? (
                <Button
                  variant="bare"
                  size="auto"
                  type="button"
                  onClick={() => applyTextStyle({ color: null })}
                  aria-label={`${t('textColor')} ${t('optionDefault')}`}
                  className="font-[weight:inherit] text-label text-muted-foreground hover:text-foreground"
                >
                  {t('optionDefault')}
                </Button>
              ) : null}
            </label>
            <label className="font-[weight:inherit] inline-flex h-8 items-center gap-1 rounded-md border border-line-container bg-background px-1.5 text-label text-foreground">
              <span>{t('highlightColor')}</span>
              <Input
                type="color"
                value={
                  typeof textStyleAttrs.highlight === 'string'
                    ? textStyleAttrs.highlight
                    : '#FFF176'
                }
                onChange={(event) =>
                  applyTextStyle({ highlight: event.target.value.toUpperCase() })
                }
                aria-label={t('highlightColor')}
                className="inline-block h-5 w-6 cursor-pointer rounded-none border-0 bg-transparent p-0 shadow-none"
              />
              {textStyleAttrs.highlight ? (
                <Button
                  variant="bare"
                  size="auto"
                  type="button"
                  onClick={() => applyTextStyle({ highlight: null })}
                  aria-label={`${t('highlightColor')} ${t('optionDefault')}`}
                  className="font-[weight:inherit] text-label text-muted-foreground hover:text-foreground"
                >
                  {t('optionDefault')}
                </Button>
              ) : null}
            </label>
            <Sep />
            {docxFormatSelects.map((item) => {
              const raw = blockAttrs[item.name]
              const current = raw === null || raw === undefined ? '' : String(raw)
              const options = item.options.includes(current)
                ? item.options
                : [...item.options, current].sort((a, b) => Number(a) - Number(b))
              return (
                <NativeSelect
                  key={item.name}
                  aria-label={item.label}
                  data-tooltip={item.label}
                  value={current}
                  onChange={(event) => setBlockAttr(item.name, event.target.value)}
                  className="font-[weight:inherit] h-8 max-w-[8.5rem] rounded-md border border-line-container bg-background px-1.5 text-label text-foreground outline-none focus-visible:border-line-focus"
                >
                  <option value="">{`${item.label}：${t('optionDefault')}`}</option>
                  {options.map((value) => (
                    <option key={value} value={value}>
                      {`${item.label} ${value} ${item.unit}`}
                    </option>
                  ))}
                </NativeSelect>
              )
            })}
            <ToolbarBtn
              icon={Minus}
              title={t('pageBreakBefore')}
              onClick={togglePageBreakBefore}
              active={pageBreakBefore}
            />
          </>
        ) : null}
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
          icon={Eraser}
          title={t('clearFormatting')}
          onClick={() => editor.chain().focus().unsetAllMarks().clearNodes().run()}
        />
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
