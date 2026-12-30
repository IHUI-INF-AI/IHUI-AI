// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest'
import { cleanup, render } from '@testing-library/react'
import { WorkspaceToolbar } from '../workspace-frame'

afterEach(() => cleanup())

describe('WorkspaceToolbar 工作区统一工具栏', () => {
  it('渲染左侧标题区与右侧操作区', () => {
    const { container, getByText } = render(
      <WorkspaceToolbar
        leading={<span>页面标题</span>}
        actions={<button type="button">刷新</button>}
      />,
    )
    expect(container.querySelector('[data-workspace-toolbar]')).not.toBeNull()
    expect(container.querySelector('[data-workspace-toolbar-leading]')).not.toBeNull()
    expect(container.querySelector('[data-workspace-toolbar-actions]')).not.toBeNull()
    expect(getByText('页面标题')).toBeTruthy()
    expect(getByText('刷新')).toBeTruthy()
  })

  it('开启吸顶时附带粘性定位与背景，默认不吸顶', () => {
    const normal = render(<WorkspaceToolbar leading={<span>标题</span>} />)
    const normalBar = normal.container.querySelector('[data-workspace-toolbar]') as HTMLElement
    expect(normalBar.className).toContain('flex-wrap')
    expect(normalBar.className).not.toContain('sticky')

    const sticky = render(<WorkspaceToolbar sticky leading={<span>标题</span>} />)
    const stickyBar = sticky.container.querySelector('[data-workspace-toolbar]') as HTMLElement
    expect(stickyBar.className).toContain('sticky')
    expect(stickyBar.className).toContain('top-0')
    expect(stickyBar.className).toContain('bg-background')
    expect(stickyBar.className).not.toContain('backdrop-blur')
  })
})
