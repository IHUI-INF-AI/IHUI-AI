// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { getTokens } from '../../../theme/tokens'
import { MasterAcceptanceCard } from '../master-acceptance-card'
import { MasterUndoBar } from '../master-undo-bar'

afterEach(cleanup)

describe('MasterAcceptanceCard（RN 对账卡，2026-12-30）', () => {
  it('渲染标题、四态标签、清单与下一步', () => {
    render(
      <MasterAcceptanceCard
        tk={getTokens('light')}
        acceptance={{
          verdict: 'partial',
          checklist: [
            { item: '交付周报', status: 'met' },
            { item: '附同比', status: 'missing', note: '缺 11 月数据' },
          ],
          summary: '周报给了，缺同比',
          next: '补同比',
        }}
      />,
    )
    expect(screen.getByTestId('master-acceptance-card')).toBeTruthy()
    expect(screen.getByText('交付对账')).toBeTruthy()
    expect(screen.getByText('部分达成')).toBeTruthy()
    expect(screen.getByText(/交付周报/)).toBeTruthy()
    expect(screen.getByText(/缺 11 月数据/)).toBeTruthy()
    expect(screen.getByText(/补同比/)).toBeTruthy()
  })
})

describe('MasterUndoBar（RN 撤回条，2026-12-30）', () => {
  it('显示最近一条摘要，点一下调 onUndo(changeId)', () => {
    const onUndo = vi.fn().mockResolvedValue({ ok: true, message: '已撤回' })
    render(
      <MasterUndoBar
        tk={getTokens('light')}
        changes={[
          { changeId: 'undo_abc', summary: '把「小助手」改成了第 3 版' },
          { changeId: 'undo_old', summary: '建了定时任务' },
        ]}
        undoing={false}
        onUndo={onUndo}
      />,
    )
    expect(screen.getByText(/把「小助手」改成了第 3 版/)).toBeTruthy()
    expect(screen.getByText(/另有 1 条/)).toBeTruthy()
    fireEvent.click(screen.getByTestId('master-undo-bar'))
    expect(onUndo).toHaveBeenCalledWith('undo_abc')
  })

  it('最新一步不能自动撤回时显示手动入口并调用 onOpenManual(href)', () => {
    const onOpenManual = vi.fn()
    render(
      <MasterUndoBar
        tk={getTokens('light')}
        changes={[]}
        manual={{
          summary: '解散了团队「调研小组」',
          manual: { label: '去协作团队手动重建', href: '/master?view=collab' },
        }}
        undoing={false}
        onUndo={vi.fn()}
        onOpenManual={onOpenManual}
      />,
    )
    expect(screen.getByText(/不能自动撤回：解散了团队「调研小组」/)).toBeTruthy()
    fireEvent.click(screen.getByTestId('master-undo-manual-bar'))
    expect(onOpenManual).toHaveBeenCalledWith('/master?view=collab')
    expect(screen.queryByTestId('master-undo-bar')).toBeNull()
  })

  it('没有可撤回改动不渲染', () => {
    const { container } = render(
      <MasterUndoBar tk={getTokens('light')} changes={[]} undoing={false} onUndo={vi.fn()} />,
    )
    expect(container.querySelector('[data-testid="master-undo-bar"]')).toBeNull()
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
