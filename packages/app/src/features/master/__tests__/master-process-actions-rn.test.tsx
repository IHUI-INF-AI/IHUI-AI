// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'

import { getTokens } from '../../../theme/tokens'
import { MasterProcessActions } from '../master-process-actions'

afterEach(cleanup)

const CALLS = [
  {
    id: 'master-tool-0-list_agents',
    toolName: 'list_agents',
    args: {},
    result: null,
    status: 'success' as const,
    isError: false,
    iteration: 1,
    durationMs: 1200,
    serverSource: 'builtin' as const,
  },
  {
    id: 'master-tool-1-create_agent',
    toolName: 'create_agent',
    args: {},
    result: null,
    status: 'error' as const,
    isError: true,
    iteration: 2,
    durationMs: 3500,
    serverSource: 'builtin' as const,
  },
]

describe('MasterProcessActions（RN 过程动作卡，2026-12-30）', () => {
  it('默认只显示一行摘要，点开后逐条显示动作步骤，再点收起', () => {
    render(<MasterProcessActions toolCalls={CALLS} tk={getTokens('light')} />)
    expect(screen.getByTestId('master-process-actions-toggle')).toBeTruthy()
    expect(screen.queryByTestId('master-process-actions-list')).toBeNull()

    fireEvent.click(screen.getByTestId('master-process-actions-toggle'))
    expect(screen.getByTestId('master-process-actions-list')).toBeTruthy()
    expect(screen.getByTestId('master-process-step-0')).toBeTruthy()
    expect(screen.getByTestId('master-process-step-1')).toBeTruthy()
    expect(screen.getByText('1.2s')).toBeTruthy()
    expect(screen.getByText('3.5s')).toBeTruthy()

    fireEvent.click(screen.getByTestId('master-process-actions-toggle'))
    expect(screen.queryByTestId('master-process-actions-list')).toBeNull()
  })

  it('没有工具调用时不渲染', () => {
    const { container } = render(<MasterProcessActions toolCalls={[]} tk={getTokens('light')} />)
    expect(container.querySelector('[data-testid="master-process-actions-toggle"]')).toBeNull()
  })
})
