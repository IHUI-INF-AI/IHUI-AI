import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createElement, type ReactNode } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import AsyncStorage from '@react-native-async-storage/async-storage'
import { officePreviewZoomStorageKey } from '@ihui/shared/utils/office-preview-zoom'
import { OfficeReadOnlyPreview } from '../src/components/office-preview/OfficeReadOnlyPreview'

const HERE = dirname(fileURLToPath(import.meta.url))
const FIXTURES = join(HERE, '__fixtures__')

function fixtureBytes(name: string): Uint8Array {
  const base64 = readFileSync(join(FIXTURES, name), 'utf8').trim()
  const binary = atob(base64)
  const bytes = new Uint8Array(binary.length)
  for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index)
  return bytes
}

const DOCX_BYTES = fixtureBytes('office-preview-sample.docx.b64')
const PPTX_BYTES = fixtureBytes('office-preview-sample.pptx.b64')
const XLSX_BYTES = fixtureBytes('office-preview-sample.xlsx.b64')

vi.mock('react-native', () => {
  const flatten = (value: unknown): unknown =>
    Array.isArray(value) ? Object.assign({}, ...value.filter(Boolean).map(flatten)) : value
  const make = (tag: string) =>
    function MockComponent(props: {
      children?: ReactNode
      style?: unknown
      contentContainerStyle?: unknown
      onPress?: () => void
      testID?: string
      [key: string]: unknown
    }) {
      const { children, style, contentContainerStyle, onPress, testID, ...rest } = props
      const domProps: Record<string, unknown> = {
        ...rest,
        'data-testid': testID,
        onClick: onPress,
        style: flatten([style, contentContainerStyle]),
      }
      delete domProps.horizontal
      delete domProps.showsHorizontalScrollIndicator
      delete domProps.numberOfLines
      delete domProps.onLayout
      return createElement(tag, domProps, children)
    }
  return {
    View: make('div'),
    Text: make('span'),
    ScrollView: make('div'),
    PanResponder: { create: () => ({ panHandlers: {} }) },
  }
})

vi.mock('@ihui/ui-native', () => ({
  AppImage: () => null,
  Loading: () => createElement('div', null, 'Loading'),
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
        'data-testid': props.testID,
        onClick: props.onPress,
      },
      props.children,
    ),
  Input: (props: {
    value?: string
    onChangeText?: (value: string) => void
    placeholder?: string
    testID?: string
  }) =>
    createElement('input', {
      value: props.value ?? '',
      placeholder: props.placeholder,
      'data-testid': props.testID,
      onChange: (event: { target: { value: string } }) => props.onChangeText?.(event.target.value),
    }),
  AppModal: (props: { visible?: boolean; children?: ReactNode; testID?: string }) =>
    props.visible ? createElement('div', { 'data-testid': props.testID }, props.children) : null,
}))

vi.mock('@ihui/rn-app', () => ({
  SearchInput: (props: {
    value?: string
    onChangeText?: (value: string) => void
    placeholder?: string
    testID?: string
  }) =>
    createElement('input', {
      value: props.value ?? '',
      placeholder: props.placeholder,
      'data-testid': props.testID,
      onChange: (event: { target: { value: string } }) => props.onChangeText?.(event.target.value),
    }),
}))

vi.mock('../src/context/ThemeContext', () => ({
  useTheme: () => ({ resolvedTheme: 'light' }),
}))

afterEach(() => {
  cleanup()
})

function renderPreview(kind: 'docx' | 'pptx' | 'xlsx', options?: { fileId?: string }) {
  const fileId = options?.fileId ?? `${kind}-file-1`
  const fileName = `sample.${kind}`
  const bytes = kind === 'docx' ? DOCX_BYTES : kind === 'pptx' ? PPTX_BYTES : XLSX_BYTES
  return render(
    createElement(OfficeReadOnlyPreview, {
      fileId,
      fileName,
      kind,
      bytes,
      onRequestEdit: vi.fn(),
    }),
  )
}

describe('OfficeReadOnlyPreview DOCX 只读预览', () => {
  it('A4 纸面渲染正文与表格，多页页码导航可上一页/下一页', async () => {
    renderPreview('docx')
    expect(await screen.findByTestId('office-preview-paper-1')).toBeTruthy()
    expect(screen.getByText('季度经营报告')).toBeTruthy()
    const indicator = screen.getByTestId('office-preview-page-indicator')
    const match = /^1\/(\d+)$/.exec(indicator.textContent ?? '')
    expect(match).toBeTruthy()
    const pageCount = Number(match![1])
    expect(pageCount).toBeGreaterThan(1)

    fireEvent.click(screen.getByTestId('office-preview-next-page'))
    expect(await screen.findByTestId('office-preview-paper-2')).toBeTruthy()
    expect(screen.getByTestId('office-preview-page-indicator').textContent).toBe(`2/${pageCount}`)

    fireEvent.click(screen.getByTestId('office-preview-prev-page'))
    expect(await screen.findByTestId('office-preview-paper-1')).toBeTruthy()
    expect(screen.getByTestId('office-preview-page-indicator').textContent).toBe(`1/${pageCount}`)
  })

  it('跳页输入页码后直接落到目标页', async () => {
    renderPreview('docx')
    await screen.findByTestId('office-preview-paper-1')
    fireEvent.click(screen.getByTestId('office-preview-jump-toggle'))
    const jumpInput = screen.getByPlaceholderText('输入页码')
    fireEvent.change(jumpInput, { target: { value: '2' } })
    fireEvent.click(screen.getByTestId('office-preview-jump-confirm'))
    expect(await screen.findByTestId('office-preview-paper-2')).toBeTruthy()
  })

  it('缩放按钮 10% 步进、百分比复位与边界夹取（40%–200%）', async () => {
    renderPreview('docx', { fileId: 'zoom-boundary-file' })
    await screen.findByTestId('office-preview-paper-1')
    expect(screen.getByTestId('office-preview-zoom-reset').textContent).toBe('100%')
    fireEvent.click(screen.getByTestId('office-preview-zoom-in'))
    expect(screen.getByTestId('office-preview-zoom-reset').textContent).toBe('110%')
    fireEvent.click(screen.getByTestId('office-preview-zoom-out'))
    expect(screen.getByTestId('office-preview-zoom-reset').textContent).toBe('100%')
    fireEvent.click(screen.getByTestId('office-preview-zoom-in'))
    fireEvent.click(screen.getByTestId('office-preview-zoom-in'))
    expect(screen.getByTestId('office-preview-zoom-reset').textContent).toBe('120%')
    fireEvent.click(screen.getByTestId('office-preview-zoom-reset'))
    expect(screen.getByTestId('office-preview-zoom-reset').textContent).toBe('100%')

    for (let index = 0; index < 12; index += 1) {
      fireEvent.click(screen.getByTestId('office-preview-zoom-out'))
    }
    expect(screen.getByTestId('office-preview-zoom-reset').textContent).toBe('40%')
    expect((screen.getByTestId('office-preview-zoom-out') as HTMLButtonElement).disabled).toBe(true)
    expect((screen.getByTestId('office-preview-zoom-in') as HTMLButtonElement).disabled).toBe(false)
  })

  it('整页/适宽/1:1 预设按钮生效（适宽回到 100%）', async () => {
    renderPreview('docx', { fileId: 'zoom-preset-file' })
    await screen.findByTestId('office-preview-paper-1')
    fireEvent.click(screen.getByTestId('office-preview-actual-size'))
    const actual = screen.getByTestId('office-preview-zoom-reset').textContent ?? ''
    expect(actual).not.toBe('100%')
    fireEvent.click(screen.getByTestId('office-preview-fit-width'))
    expect(screen.getByTestId('office-preview-zoom-reset').textContent).toBe('100%')
    fireEvent.click(screen.getByTestId('office-preview-fit-page'))
    const pageText = screen.getByTestId('office-preview-zoom-reset').textContent ?? ''
    expect(pageText).toMatch(/^\d+%$/)
  })

  it('按文件记忆缩放比例：改到 110% 后重开同一文件仍为 110%，存储键与共享规则同源', async () => {
    const storageKey = officePreviewZoomStorageKey('docx', 'memory-file-1')
    const first = renderPreview('docx', { fileId: 'memory-file-1' })
    await screen.findByTestId('office-preview-paper-1')
    fireEvent.click(screen.getByTestId('office-preview-zoom-in'))
    expect(screen.getByTestId('office-preview-zoom-reset').textContent).toBe('110%')
    await waitFor(() => {
      expect(vi.mocked(AsyncStorage.setItem)).toHaveBeenCalledWith(storageKey, '1.1')
    })
    first.unmount()

    renderPreview('docx', { fileId: 'memory-file-1' })
    await waitFor(() => {
      expect(screen.getByTestId('office-preview-zoom-reset').textContent).toBe('110%')
    })
  })

  it('预览内查找：匹配计数、下一条/上一条定位，并按文本片段高亮当前命中', async () => {
    renderPreview('docx', { fileId: 'find-file-1' })
    await screen.findByTestId('office-preview-paper-1')
    fireEvent.click(screen.getByTestId('office-preview-find-toggle'))
    const input = screen.getByPlaceholderText('在文档中查找')
    fireEvent.change(input, { target: { value: '查找目标' } })
    expect(await screen.findByText('1/1')).toBeTruthy()
    await waitFor(() => expect(screen.getByTestId('office-preview-paper-2')).toBeTruthy())
    const active = screen.getByText('查找目标') as HTMLElement
    expect(active.style.backgroundColor.replace(/\s/g, '')).toContain('245,158,11')

    fireEvent.change(input, { target: { value: '正文内容' } })
    expect(await screen.findByText('1/26')).toBeTruthy()
    fireEvent.click(screen.getByTestId('office-preview-find-next'))
    expect(await screen.findByText('2/26')).toBeTruthy()
    fireEvent.click(screen.getByTestId('office-preview-find-prev'))
    expect(await screen.findByText('1/26')).toBeTruthy()
    fireEvent.click(screen.getByTestId('office-preview-find-close'))
    expect(screen.queryByPlaceholderText('在文档中查找')).toBeNull()
  })

  it('全屏阅读可进入并退出（退出后回到普通预览）', async () => {
    renderPreview('docx', { fileId: 'fullscreen-file-1' })
    await screen.findByTestId('office-preview-paper-1')
    expect(screen.queryByTestId('office-readonly-fullscreen')).toBeNull()
    fireEvent.click(screen.getByTestId('office-preview-fullscreen-toggle'))
    expect(screen.getByTestId('office-readonly-fullscreen')).toBeTruthy()
    const exitButton = screen.getByText('退出全屏')
    fireEvent.click(exitButton)
    expect(screen.queryByTestId('office-readonly-fullscreen')).toBeNull()
  })
})

describe('OfficeReadOnlyPreview PPTX / XLSX 只读预览', () => {
  it('PPTX 按页渲染幻灯片文本，页码可翻页', async () => {
    renderPreview('pptx', { fileId: 'pptx-file-1' })
    expect(await screen.findByTestId('office-preview-slide-1')).toBeTruthy()
    expect(screen.getByText('旧标题')).toBeTruthy()
    expect(screen.getByTestId('office-preview-page-indicator').textContent).toBe('1/2')
    fireEvent.click(screen.getByTestId('office-preview-next-page'))
    expect(await screen.findByTestId('office-preview-slide-2')).toBeTruthy()
    expect(screen.getByText('第二页内容')).toBeTruthy()
    expect(screen.getByTestId('office-preview-page-indicator').textContent).toBe('2/2')

    // 查找按文本块命中并高亮（命中索引仍按块分组）
    fireEvent.click(screen.getByTestId('office-preview-find-toggle'))
    fireEvent.change(screen.getByPlaceholderText('在文档中查找'), { target: { value: '旧正文' } })
    expect(await screen.findByTestId('office-preview-slide-1')).toBeTruthy()
    expect(screen.getByTestId('office-preview-find-count').textContent).toBe('1/1')
    const active = screen.getByText('旧正文') as HTMLElement
    expect(active.style.backgroundColor.replace(/\s/g, '')).toContain('245,158,11')
  })

  it('XLSX 渲染只读单元格网格并可切换工作表，查找可命中单元格', async () => {
    renderPreview('xlsx', { fileId: 'xlsx-file-1' })
    expect(await screen.findByTestId('office-preview-sheet-page-1')).toBeTruthy()
    expect(screen.getByText('产品')).toBeTruthy()
    expect(screen.getByText('查找目标')).toBeTruthy()
    fireEvent.click(screen.getByTestId('office-preview-sheet-tab-1'))
    expect(await screen.findByTestId('office-preview-sheet-page-2')).toBeTruthy()
    expect(screen.getByText('库存')).toBeTruthy()

    // 切回销售表：查找命中单元格并按片段高亮（命中索引仍按行列分组）
    fireEvent.click(screen.getByTestId('office-preview-sheet-tab-0'))
    expect(await screen.findByTestId('office-preview-sheet-page-1')).toBeTruthy()
    fireEvent.click(screen.getByTestId('office-preview-find-toggle'))
    fireEvent.change(screen.getByPlaceholderText('在文档中查找'), { target: { value: '查找目标' } })
    expect(await screen.findByText('1/1')).toBeTruthy()
    const cell = screen.getByText('查找目标') as HTMLElement
    expect(cell.style.backgroundColor.replace(/\s/g, '')).toContain('245,158,11')
  })
})
