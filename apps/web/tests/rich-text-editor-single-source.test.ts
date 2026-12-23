// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 富文本编辑器单一真源守卫：全项目只允许 RichTextEditor 一条富文本入口，禁止业务页直引 Tiptap。

import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative, resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

const WEB_ROOT = resolve(__dirname, '..')

function collectSourceFiles(dir: string): string[] {
  const files: string[] = []
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry)
    if (statSync(full).isDirectory()) {
      if (entry === '__tests__' || entry === 'node_modules' || entry === '.next') continue
      files.push(...collectSourceFiles(full))
      continue
    }
    if (!/\.(ts|tsx)$/.test(entry) || /\.(test|spec)\.(ts|tsx)$/.test(entry)) continue
    files.push(full)
  }
  return files
}

const sourceFiles = [
  ...collectSourceFiles(join(WEB_ROOT, 'src')),
  ...collectSourceFiles(join(WEB_ROOT, 'app')),
]

function rel(file: string): string {
  return relative(WEB_ROOT, file).replace(/\\/g, '/')
}

function read(relPath: string): string {
  return readFileSync(join(WEB_ROOT, relPath), 'utf8')
}

const TIPTAP_INTERNAL_IMPORTERS = new Set([
  'src/components/form/TiptapRichText.tsx',
  'src/components/form/TiptapToolbar.tsx',
  'src/components/editor/RichTextEditor.tsx',
])

describe('富文本编辑器唯一入口守卫', () => {
  it('只有 Tiptap 底座与 RichTextEditor 可以引用 Tiptap/内部实现', () => {
    const internalImportRe =
      /(?:from\s*['"]|import\(\s*['"])(?:@tiptap\/[^'"]+|@\/components\/form\/Tiptap[^'"]+|\.\/Tiptap[^'"]*)['"]/
    const offenders = sourceFiles
      .filter((file) => !TIPTAP_INTERNAL_IMPORTERS.has(rel(file)))
      .filter((file) => internalImportRe.test(readFileSync(file, 'utf8')))
      .map(rel)
    expect(offenders).toEqual([])
  })

  it('不得出现第二套 contentEditable 富文本编辑器或 execCommand 排版实现', () => {
    const secondEditorRe =
      /(?<!\[)\bcontentEditable\s*=|execCommand\(\s*['"](?:bold|italic|underline|insertHTML|formatBlock|createLink)['"]/i
    const offenders = sourceFiles
      .filter((file) => secondEditorRe.test(readFileSync(file, 'utf8')))
      .map(rel)
    expect(offenders).toEqual([])
  })

  it('唯一工具栏走共享 Button 与统一主题类，不再自写裸按钮样式', () => {
    const code = read('src/components/form/TiptapToolbar.tsx')
    expect(code).toContain("import { Button } from '@ihui/ui-react'")
    expect(code).toContain('RICH_TEXT_TOOLBAR_CLASS')
    expect(code).toContain('<Button')
    expect(code).not.toContain("'<button")
    expect(code).not.toContain('TOOL_BTN')
  })

  it('统一工具栏补齐行内代码、两端对齐与清除格式，多语言文案齐备', () => {
    const code = read('src/components/form/TiptapToolbar.tsx')
    expect(code).toContain('.toggleCode()')
    expect(code).toContain("setTextAlign('justify')")
    expect(code).toContain('.unsetAllMarks().clearNodes()')
    for (const loc of ['zh-CN', 'zh-TW', 'en', 'ja', 'ko']) {
      const file = resolve(WEB_ROOT, '..', '..', 'packages/i18n/messages/web', `${loc}.json`)
      const messages = JSON.parse(readFileSync(file, 'utf8')) as {
        editor?: { toolbar?: Record<string, string> }
      }
      for (const key of ['inlineCode', 'alignJustify', 'clearFormatting']) {
        expect(messages.editor?.toolbar?.[key], `${loc} ${key}`).toBeTruthy()
      }
    }
  })

  it('外壳、正文与骨架共用同一主题真源，业务页不再覆盖编辑器内部样式', () => {
    expect(read('src/components/form/TiptapRichText.tsx')).toContain('RICH_TEXT_FRAME_CLASS')
    expect(read('src/components/form/TiptapRichText.tsx')).toContain('RICH_TEXT_BODY_CLASS')
    expect(read('src/components/media/doc-edit-panel.tsx')).not.toContain('[&_.tiptap]')
    expect(read('src/components/publish/RichTextEditor.tsx')).not.toContain('rounded-none border-0')
  })

  it('六个表单入口已切到统一延迟加载封装', () => {
    for (const file of [
      'app/(main)/admin/edu/course/CourseDialog.tsx',
      'app/(main)/admin/edu/learn/LearnDialog.tsx',
      'app/(main)/admin/edu/learn/recorded/RecordedDialog.tsx',
      'app/(main)/admin/live/ChannelFormDialog.tsx',
      'app/(main)/admin/news/NewsInfoDialog.tsx',
      'app/(main)/resources/edit/ResourceForm.tsx',
    ]) {
      const code = read(file)
      expect(code).toContain("from '@/components/editor/LazyRichTextEditor'")
      expect(code).toContain('<LazyRichTextEditor')
      expect(code).not.toContain('TiptapRichText')
      expect(code).not.toContain("from '@/components/editor/RichTextEditor'")
    }
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
