import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { createElement, type ReactNode } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'

vi.mock('react-native', () => {
  const make =
    (tag: string) =>
    (props: {
      children?: ReactNode
      testID?: string
      style?: unknown
      numberOfLines?: number
      [key: string]: unknown
    }) => {
      const { children, testID, ...rest } = props
      return createElement(tag, { ...rest, 'data-testid': testID }, children)
    }
  return { View: make('div'), Text: make('span') }
})

const versionsList = [
  { id: 'ver-3', version: 3, size: 120, changeLog: '最新稿', createdAt: '2027-01-02T10:00:00.000Z' },
  { id: 'ver-2', version: 2, size: 100, changeLog: '旧稿', createdAt: '2027-01-01T10:00:00.000Z' },
]
const fetchApiMock = vi.fn(async (url: string) => {
  if (url.includes('/versions')) return { success: true, data: { list: versionsList } }
  return { success: true, data: {} }
})
vi.mock('@ihui/api-client', () => ({
  fetchApi: (url: string) => fetchApiMock(url),
  getBaseUrl: () => 'https://api.test',
  getToken: () => 'token',
}))
vi.mock('expo-file-system/legacy', () => ({
  cacheDirectory: 'file:///cache/',
  downloadAsync: vi.fn(),
}))
vi.mock('../src/context/ThemeContext', () => ({ useTheme: () => ({ resolvedTheme: 'light' }) }))
vi.mock('../src/share/share-service', () => ({ useShare: () => vi.fn(async () => 'shared') }))
const officeVersionMock = vi.hoisted(() => ({
  extract: vi.fn(async (_name: string, bytes: Uint8Array) => new TextDecoder().decode(bytes)),
  kind: vi.fn((name: string) => {
    if (/\.docx$/i.test(name)) return 'docx'
    if (/\.pptx$/i.test(name)) return 'pptx'
    if (/\.xlsx$/i.test(name)) return 'xlsx'
    return null
  }),
}))
vi.mock('@ihui/shared/utils/office-version-text', () => ({
  officeVersionBinaryKind: (name: string) => officeVersionMock.kind(name),
  extractOfficeVersionText: (name: string, bytes: Uint8Array) => officeVersionMock.extract(name, bytes),
}))
vi.mock('@ihui/rn-app', () => ({ EmptyState: () => null }))
vi.mock('@ihui/ui-native', () => ({
  Button: (props: {
    children?: ReactNode
    onPress?: () => void
    disabled?: boolean
    testID?: string
  }) =>
    createElement(
      'button',
      {
        type: 'button',
        disabled: props.disabled,
        onClick: props.onPress,
        'data-testid': props.testID,
      },
      props.children,
    ),
}))

import { OfficeFileVersionsPanel } from '../src/components/OfficeFileVersionsPanel'

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  fetchApiMock.mockClear()
  officeVersionMock.extract.mockClear()
  officeVersionMock.kind.mockClear()
})

describe('RN 版本面板内容级对比', () => {
  it('文本/结构化文件拉取两版本内容并展示新增删除行数与差异样例', async () => {
    const oldText = '第一行\n旧内容\n保持不变'
    const newText = '第一行\n新内容\n新增一列\n保持不变'
    const fetchMock = vi.fn(async (input: unknown) => {
      const url = String(input)
      if (url.includes('/versions/2/content')) {
        return { ok: true, status: 200, text: async () => oldText }
      }
      if (url.includes('/versions/3/content')) {
        return { ok: true, status: 200, text: async () => newText }
      }
      return { ok: false, status: 404, text: async () => '' }
    })
    vi.stubGlobal('fetch', fetchMock)

    render(createElement(OfficeFileVersionsPanel, { fileId: 'file-1', fileName: '项目笔记.imind' }))
    fireEvent.click(await screen.findByTestId('office-version-compare-2'))
    await waitFor(() => expect(screen.getByTestId('office-versions-compare-content')).toBeTruthy())
    expect(screen.getByText('内容差异：新增约 2 行，删除约 1 行')).toBeTruthy()
    expect(screen.getByText('- 旧内容')).toBeTruthy()
    expect(screen.getByText('+ 新内容')).toBeTruthy()
    expect(screen.getByText('+ 新增一列')).toBeTruthy()
    expect(fetchMock).toHaveBeenCalledTimes(2)
    expect(String(fetchMock.mock.calls[0]?.[0])).toContain('/api/workspace/files/file-1/versions/2/content')
    expect(String(fetchMock.mock.calls[1]?.[0])).toContain('/api/workspace/files/file-1/versions/3/content')
  })

  it('Office 二进制格式拉取两版本内容并提取正文做行级差异', async () => {
    const oldBytes = new TextEncoder().encode('第一段\n旧内容\n保持不变')
    const newBytes = new TextEncoder().encode('第一段\n新内容\n新增内容\n保持不变')
    const fetchMock = vi.fn(async (input: unknown) => {
      const url = String(input)
      const bytes = url.includes('/versions/2/content') ? oldBytes : newBytes
      return {
        ok: true,
        status: 200,
        arrayBuffer: async () => bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength),
      }
    })
    vi.stubGlobal('fetch', fetchMock)

    render(createElement(OfficeFileVersionsPanel, { fileId: 'file-1', fileName: '方案.docx' }))
    fireEvent.click(await screen.findByTestId('office-version-compare-2'))
    await waitFor(() => expect(screen.getByTestId('office-versions-compare-content')).toBeTruthy())
    expect(screen.getByText('内容差异：新增约 2 行，删除约 1 行')).toBeTruthy()
    expect(screen.getByText('- 旧内容')).toBeTruthy()
    expect(screen.getByText('+ 新内容')).toBeTruthy()
    expect(screen.getByText('+ 新增内容')).toBeTruthy()
    expect(fetchMock).toHaveBeenCalledTimes(2)
    expect(officeVersionMock.extract).toHaveBeenCalledTimes(2)
  })

  it('无法识别或解析的二进制文件仍展示摘要边界且不拉内容', async () => {
    const fetchMock = vi.fn()
    vi.stubGlobal('fetch', fetchMock)

    render(createElement(OfficeFileVersionsPanel, { fileId: 'file-1', fileName: '压缩包.zip' }))
    fireEvent.click(await screen.findByTestId('office-version-compare-2'))
    expect(await screen.findByText('二进制或非文本文件仅展示版本摘要')).toBeTruthy()
    expect(screen.queryByTestId('office-versions-compare-content')).toBeNull()
    expect(fetchMock).not.toHaveBeenCalled()
  })
})
