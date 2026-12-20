// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string) => key,
}))

afterEach(cleanup)

import { ContextChipsRow } from '../context-chips-row'

function renderWithContext(onClear = vi.fn()) {
  render(
    <ContextChipsRow
      references={[]}
      onRemoveReference={vi.fn()}
      tools={[]}
      onRemoveTool={vi.fn()}
      quoted={null}
      onClearQuoted={vi.fn()}
      workspaceContext={{ title: '模拟交易作战室', path: '/assets?tab=paper-trading' }}
      onClearWorkspaceContext={onClear}
      hasMentions={false}
      onRemoveMention={vi.fn()}
      pastePreviews={[]}
      onDismissPastePreviews={vi.fn()}
      queueItems={[]}
      onQueueRemove={vi.fn()}
    />,
  )
  return { onClear }
}

describe('当前页面上下文标签', () => {
  it('只有页面上下文时也渲染，并显示页面标题与路径', () => {
    renderWithContext()
    const chip = screen.getByTestId('workspace-context-chip')
    expect(chip.textContent).toContain('模拟交易作战室')
    expect(chip.textContent).toContain('/assets?tab=paper-trading')
  })

  it('点击移除按钮触发清除回调', () => {
    const { onClear } = renderWithContext()
    fireEvent.click(screen.getByTestId('workspace-context-clear'))
    expect(onClear).toHaveBeenCalledTimes(1)
  })
})
