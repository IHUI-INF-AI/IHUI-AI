/**
 * AI 工作台项目详情屏「预览」入口回归（RN 只读预览层接线）。
 *
 * 契约：
 * - 自研档 imind/iboard/ibase 与 RN 只读预览承接的 OOXML 档 docx/pptx/xlsx 都出现「预览」按钮；
 * - 其它类型（如 pdf / 旧格式 doc）不出预览按钮；
 * - 点击预览按钮回调带对应用户文件；未注入 onPreviewOfficeFile 时不给假按钮。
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
/** 测试档主题:与仓内其它测试同一写法（testColorScheme），不给 JSX/props 留字面量。 */
const testColorScheme: 'light' | 'dark' = 'light'

const previewable: AiWorkspaceFile[] = [
  { id: 'f-docx', name: '周报.docx', size: 1024, createdAt: '2026-12-31' },
  { id: 'f-pptx', name: '路演.pptx', size: 1024, createdAt: '2026-12-31' },
  { id: 'f-xlsx', name: '预算.xlsx', size: 1024, createdAt: '2026-12-31' },
  { id: 'f-imind', name: '笔记.imind', size: 1024, createdAt: '2026-12-31' },
  { id: 'f-iboard', name: '画板.iboard', size: 1024, createdAt: '2026-12-31' },
  { id: 'f-ibase', name: '台账.ibase', size: 1024, createdAt: '2026-12-31' },
]
const notPreviewable: AiWorkspaceFile[] = [
  { id: 'f-pdf', name: '说明.pdf', size: 1024, createdAt: '2026-12-31' },
  { id: 'f-doc', name: '旧档.doc', size: 1024, createdAt: '2026-12-31' },
]

const baseProps = {
  t,
  colorScheme: testColorScheme,
  project: { id: 'p1', name: '测试项目' },
  loading: false,
  error: '',
  onBack: vi.fn(),
  onRetry: vi.fn(),
}

afterEach(() => {
  cleanup()
  vi.clearAllMocks()
})

describe('AiWorkspaceProjectScreen 只读预览入口', () => {
  it('docx/pptx/xlsx/imind/iboard/ibase 都出现预览按钮,pdf 与旧格式 doc 不出现', () => {
    render(
      <AiWorkspaceProjectScreen
        {...baseProps}
        files={[...previewable, ...notPreviewable]}
        onPreviewOfficeFile={vi.fn()}
      />,
    )
    expect(screen.getAllByText('aiWorkspace.preview')).toHaveLength(previewable.length)
  })

  it('点 docx 行的预览按钮,回调带该文件', () => {
    const onPreviewOfficeFile = vi.fn()
    render(
      <AiWorkspaceProjectScreen
        {...baseProps}
        files={[previewable[0]!]}
        onPreviewOfficeFile={onPreviewOfficeFile}
      />,
    )
    fireEvent.click(screen.getByText('aiWorkspace.preview'))
    expect(onPreviewOfficeFile).toHaveBeenCalledTimes(1)
    expect(onPreviewOfficeFile).toHaveBeenCalledWith(previewable[0])
  })

  it('未注入 onPreviewOfficeFile ⇒ 不渲染预览按钮(不给假入口)', () => {
    render(<AiWorkspaceProjectScreen {...baseProps} files={previewable} />)
    expect(screen.queryByText('aiWorkspace.preview')).toBeNull()
  })
})
