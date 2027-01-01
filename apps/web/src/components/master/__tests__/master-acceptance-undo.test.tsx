// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { NextIntlClientProvider } from 'next-intl'
import type { ReactElement } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import zh from '@ihui/i18n/messages/web/zh-CN.json'

import { MasterAcceptanceCard } from '../master-acceptance-card'
import { MasterUndoBar } from '../master-undo-bar'

function renderZh(ui: ReactElement) {
  return render(
    <NextIntlClientProvider locale="zh-CN" messages={{ masterChat: zh.masterChat }}>
      {ui}
    </NextIntlClientProvider>,
  )
}

afterEach(cleanup)

describe('MasterAcceptanceCard（2026-12-30 对账卡）', () => {
  it('渲染标题、四态标签、清单与下一步', () => {
    renderZh(
      <MasterAcceptanceCard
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
    expect(screen.getByTestId('master-acceptance-verdict').textContent).toBe('部分达成')
    expect(screen.getByText(/交付周报/)).toBeTruthy()
    expect(screen.getByText(/缺 11 月数据/)).toBeTruthy()
    expect(screen.getByText(/补同比/)).toBeTruthy()
  })

  it('未知 verdict 回退到服务端 verdictLabel，再缺就回退「无法验证」', () => {
    const { rerender } = renderZh(
      <MasterAcceptanceCard acceptance={{ verdict: 'weird', verdictLabel: '自定义标签' }} />,
    )
    expect(screen.getByTestId('master-acceptance-verdict').textContent).toBe('自定义标签')
    rerender(
      <NextIntlClientProvider locale="zh-CN" messages={{ masterChat: zh.masterChat }}>
        <MasterAcceptanceCard acceptance={{}} />
      </NextIntlClientProvider>,
    )
    expect(screen.getByTestId('master-acceptance-verdict').textContent).toBe('无法验证')
  })

  it('没有对账数据不渲染（旧消息无卡）', () => {
    const { container } = renderZh(<MasterAcceptanceCard acceptance={null} />)
    expect(container.querySelector('[data-testid="master-acceptance-card"]')).toBeNull()
  })
})

describe('MasterUndoBar（2026-12-30 撤回条）', () => {
  it('显示最近一条可撤回摘要，点击「撤回」调 onUndo(changeId)', async () => {
    const onUndo = vi.fn().mockResolvedValue({ ok: true, message: '已撤回' })
    renderZh(
      <MasterUndoBar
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
    fireEvent.click(screen.getByTestId('master-undo-action'))
    expect(onUndo).toHaveBeenCalledWith('undo_abc')
  })

  it('没有可撤回改动不渲染', () => {
    const { container } = renderZh(<MasterUndoBar changes={[]} undoing={false} onUndo={vi.fn()} />)
    expect(container.querySelector('[data-testid="master-undo-bar"]')).toBeNull()
  })

  it('最新一步不能自动撤回时显示手动直达入口，不渲染普通撤回按钮', () => {
    renderZh(
      <MasterUndoBar
        changes={[]}
        manual={{
          summary: '解散了团队「调研小组」',
          manual: { label: '去协作团队手动重建', href: '/master?view=collab' },
        }}
        undoing={false}
        onUndo={vi.fn()}
      />,
    )
    expect(screen.getByText(/不能自动撤回：解散了团队「调研小组」/)).toBeTruthy()
    const link = screen.getByTestId('master-undo-manual-action')
    expect(link.getAttribute('href')).toBe('/master?view=collab')
    expect(link.textContent).toContain('去协作团队手动重建')
    expect(screen.queryByTestId('master-undo-bar')).toBeNull()
  })

  it('撤回中禁用按钮，防重复点', () => {
    renderZh(
      <MasterUndoBar
        changes={[{ changeId: 'undo_abc', summary: '改了一下' }]}
        undoing
        onUndo={vi.fn()}
      />,
    )
    const button = screen.getByTestId('master-undo-action') as HTMLButtonElement
    expect(button.disabled).toBe(true)
    expect(button.textContent).toContain('撤回中')
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
