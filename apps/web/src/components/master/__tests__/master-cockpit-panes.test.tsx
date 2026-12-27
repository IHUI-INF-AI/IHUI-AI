// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { createRef } from 'react'
import { cleanup, render } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { MasterCockpitPanes } from '../master-cockpit-panes'

vi.mock('next-intl', () => ({ useTranslations: () => (key: string) => key }))

afterEach(cleanup)

const noop = () => {}
const handleProps = {
  onPointerDown: noop,
  onPointerMove: noop,
  onPointerUp: noop,
  onReset: noop,
  onNudge: noop,
}

function renderPanes(options: { compactDock: boolean; pane: 'agents' | 'pulse' }) {
  return render(
    <MasterCockpitPanes
      panesRef={createRef<HTMLDivElement>()}
      compactDock={options.compactDock}
      pane={options.pane}
      rightWidth={360}
      libraryAria="智能体库"
      handleProps={handleProps}
      agents={<div data-testid="agents" />}
      pulse={<div data-testid="pulse" />}
    />,
  )
}

describe('MasterCockpitPanes 两栏骨架', () => {
  it('宽屏非紧凑档：库与动态同铺，带可拖拽分隔条与右栏宽度变量', () => {
    const { container } = renderPanes({ compactDock: false, pane: 'agents' })
    const root = container.querySelector('[data-master-panes]') as HTMLElement | null
    expect(root?.getAttribute('data-compact')).toBe('false')
    expect(root?.getAttribute('data-pane')).toBe('agents')
    expect(root?.style.getPropertyValue('--pane-right')).toBe('360px')

    const section = container.querySelector('section')
    expect(section?.getAttribute('aria-label')).toBe('智能体库')
    expect(section?.classList.contains('hidden')).toBe(false)
    expect(section?.querySelector('[data-testid="agents"]')).toBeTruthy()
    expect(container.querySelector('aside')?.querySelector('[data-testid="pulse"]')).toBeTruthy()
    expect(container.querySelector('[role="separator"]')).toBeTruthy()
  })

  it('紧凑档页签：只显示当前 pane，隐藏分隔条，互斥用 hidden 而不是卸载', () => {
    const { container } = renderPanes({ compactDock: true, pane: 'pulse' })
    const section = container.querySelector('section')
    const aside = container.querySelector('aside')
    expect(section?.classList.contains('hidden')).toBe(true)
    expect(aside?.classList.contains('hidden')).toBe(false)
    expect(section?.querySelector('[data-testid="agents"]')).toBeTruthy()
    expect(aside?.querySelector('[data-testid="pulse"]')).toBeTruthy()
    expect(container.querySelector('[role="separator"]')).toBeNull()
  })
})
