// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​‌​​‌‌‌‌​‌​‌​‌‌​‌‍‍​‌​‌​​‌​‍‍​‌​​‌‍‍​‌​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍‍​‌​‌​​‌‌‌‌‍‍​‌‌​‌‌‌​‍‌‌‌​‌​​‌‌‌​‌​​‌​‌​​‌‌‌‌‍‍‌​‌‌​‌‌‌​‍‍​‌​‌​​‌‌‍‍​‌​​‌‌‌​‍‍​‌​​‌‌‌‌‍‍​‌​​‌‌​​‍‍​‌‌​‌‍‍‌​‌​​‌‌‌‍‍​‍‍​‌​​‌‌‌​‍‍​‌​‌‌​‌‌‌‍‍‍‌​​‌​‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * AI 工作台项目详情屏「转可编辑副本」入口回归。
 *
 * 契约(对齐 Web 与共享映射表 document-capabilities):
 * - 按钮只在扩展名命中 EDITABLE_COPY_TARGET_EXTS 的旧格式(doc/docm/rtf/odt/xls/.../ppt/odp 等)出现;
 *   已经是可编辑 OOXML 的 docx/xlsx/pptx 与自研 imind/iboard/ibase 不渲染该键;
 * - 未接线 onConvertEditableCopy 时不给假按钮;
 * - 生成中(editableCopyFileId 命中该行)切换等待文案且逐行禁用,不重复触发回调;
 * - 每行附带「新副本、不改原文件」提示。
 */
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { AiWorkspaceFile, TFunction } from '@ihui/types'
import { AiWorkspaceProjectScreen } from '../AiWorkspaceProjectScreen'

vi.mock('../../../components/ErrorToast', () => ({
  ErrorToast: ({ message }: { message?: string | null }) =>
    message && message.trim() ? <div>{message}</div> : null,
}))

const t = ((key: string) => key) as unknown as TFunction

const docFile: AiWorkspaceFile = {
  id: 'f-doc',
  name: '季度报告.doc',
  size: 2048,
  createdAt: '2026-12-31',
}
const pptFile: AiWorkspaceFile = {
  id: 'f-ppt',
  name: '年终演示.ppt',
  size: 4096,
  createdAt: '2026-12-31',
}
const docxFile: AiWorkspaceFile = {
  id: 'f-docx',
  name: '定稿.docx',
  size: 3072,
  createdAt: '2026-12-31',
}
const mindFile: AiWorkspaceFile = {
  id: 'f-imind',
  name: '笔记.imind',
  size: 1024,
  createdAt: '2026-12-31',
}

const LIGHT_SCHEME = 'light' as const

const baseProps = {
  t,
  colorScheme: LIGHT_SCHEME,
  project: { id: 'p1', name: '测试项目' },
  loading: false,
  error: '',
  onBack: vi.fn(),
  onRetry: vi.fn(),
  files: [docFile, pptFile, docxFile, mindFile],
}

afterEach(() => {
  cleanup()
  vi.clearAllMocks()
})

describe('AiWorkspaceProjectScreen 可编辑副本入口', () => {
  it('旧格式 doc/ppt 出现按钮,可编辑 OOXML 与自研档不出现', () => {
    render(<AiWorkspaceProjectScreen {...baseProps} onConvertEditableCopy={vi.fn()} />)
    const buttons = screen.getAllByText('aiWorkspace.officeEditableCopyButton')
    expect(buttons).toHaveLength(2)
    expect(screen.queryByText('定稿.docx')).toBeTruthy()
    expect(screen.queryByText('笔记.imind')).toBeTruthy()
  })

  it('点击旧格式行按钮,回调带对应文件', () => {
    const onConvertEditableCopy = vi.fn()
    render(
      <AiWorkspaceProjectScreen
        {...baseProps}
        files={[docFile]}
        onConvertEditableCopy={onConvertEditableCopy}
      />,
    )
    fireEvent.click(screen.getByText('aiWorkspace.officeEditableCopyButton'))
    expect(onConvertEditableCopy).toHaveBeenCalledTimes(1)
    expect(onConvertEditableCopy).toHaveBeenCalledWith(docFile)
  })

  it('未注入回调 ⇒ 不渲染该按钮(不给假入口)', () => {
    render(<AiWorkspaceProjectScreen {...baseProps} />)
    expect(screen.queryByText('aiWorkspace.officeEditableCopyButton')).toBeNull()
    expect(screen.queryByText('aiWorkspace.officeEditableCopyConverting')).toBeNull()
  })

  it('生成中 ⇒ 该行切等待文案,点击不重复回调', () => {
    const onConvertEditableCopy = vi.fn()
    render(
      <AiWorkspaceProjectScreen
        {...baseProps}
        files={[docFile]}
        editableCopyFileId={docFile.id}
        onConvertEditableCopy={onConvertEditableCopy}
      />,
    )
    expect(screen.getByText('aiWorkspace.officeEditableCopyConverting')).toBeTruthy()
    expect(screen.queryByText('aiWorkspace.officeEditableCopyButton')).toBeNull()
    fireEvent.click(screen.getByText('aiWorkspace.officeEditableCopyConverting'))
    expect(onConvertEditableCopy).not.toHaveBeenCalled()
  })

  it('提示「不改原文件」只在旧格式行出现', () => {
    render(<AiWorkspaceProjectScreen {...baseProps} onConvertEditableCopy={vi.fn()} />)
    const hints = screen.getAllByText('aiWorkspace.officeEditableCopyHint')
    expect(hints).toHaveLength(2)
  })

  it('失败回执文案通过错误条渲染', () => {
    render(
      <AiWorkspaceProjectScreen
        {...baseProps}
        editableCopyError="aiWorkspace.officeEditableCopyFailed"
        onConvertEditableCopy={vi.fn()}
      />,
    )
    expect(screen.getByText('aiWorkspace.officeEditableCopyFailed')).toBeTruthy()
  })
})
