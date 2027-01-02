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
      [key: string]: unknown
    }) => {
      const { children, testID, ...rest } = props
      return createElement(tag, { ...rest, 'data-testid': testID }, children)
    }
  return { View: make('div'), Text: make('span') }
})

vi.mock('expo-file-system/legacy', () => ({
  cacheDirectory: 'file:///cache/',
  EncodingType: { UTF8: 'utf8' },
  writeAsStringAsync: vi.fn(async () => undefined),
  deleteAsync: vi.fn(async () => undefined),
}))

const reviseMock = vi.fn()
vi.mock('@ihui/api-client', () => ({
  reviseOfficeDocument: (...args: unknown[]) => reviseMock(...args),
}))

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
  Input: (props: { value?: string; placeholder?: string; onChangeText?: (value: string) => void }) =>
    createElement('input', {
      value: props.value ?? '',
      placeholder: props.placeholder,
      onChange: (event: { target: { value: string } }) => props.onChangeText?.(event.target.value),
    }),
}))

import { OfficeTextAiRevision } from '../src/components/OfficeTextAiRevision'

afterEach(() => {
  cleanup()
  reviseMock.mockReset()
})

describe('RN 非 Word 文本 AI 修订面板', () => {
  it('调用修订服务、展示逐处修改并应用合并文本', async () => {
    reviseMock.mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({
        code: 0,
        data: { originalText: '第一行\n旧文字', revisedText: '第一行\n新文字' },
      }),
    })
    const onApply = vi.fn(() => null)
    const onClose = vi.fn()
    render(
      createElement(OfficeTextAiRevision, {
        sourceText: '第一行\n旧文字',
        onApply,
        onClose,
      }),
    )

    fireEvent.click(screen.getByTestId('office-text-ai-start'))
    await waitFor(() => expect(screen.getByText('共 1 处修改')).toBeTruthy())
    expect(reviseMock).toHaveBeenCalledTimes(1)
    fireEvent.click(screen.getByTestId('office-text-ai-apply'))
    expect(onApply).toHaveBeenCalledWith('第一行\n新文字')
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it('驳回修改后应用时保留原文，并展示写回错误', async () => {
    reviseMock.mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({
        code: 0,
        data: { originalText: '旧内容', revisedText: '新内容' },
      }),
    })
    const onApply = vi.fn(() => '修订结果与当前文档条目数量不一致')
    render(
      createElement(OfficeTextAiRevision, {
        sourceText: '旧内容',
        onApply,
        onClose: vi.fn(),
      }),
    )

    fireEvent.click(screen.getByTestId('office-text-ai-start'))
    await waitFor(() => expect(screen.getByText('共 1 处修改')).toBeTruthy())
    fireEvent.click(screen.getByText('全部驳回'))
    fireEvent.click(screen.getByTestId('office-text-ai-apply'))
    expect(onApply).toHaveBeenCalledWith('旧内容')
    expect(await screen.findByText('修订结果与当前文档条目数量不一致')).toBeTruthy()
  })
})
