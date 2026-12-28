import { describe, expect, it, vi } from 'vitest'
import * as React from 'react'
import { createRoot } from 'react-dom/client'

import { WorkPanel, type WorkPanelProps } from '../work-panel'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

function baseProps(overrides: Partial<WorkPanelProps> = {}): WorkPanelProps {
  return {
    open: true,
    onClose: () => {},
    onBack: () => {},
    onForward: () => {},
    onReload: () => {},
    onStop: () => {},
    isPicking: false,
    canBack: true,
    canForward: true,
    favorites: [],
    recentUrls: [],
    onSelectFromList: () => {},
    onManageLibrary: () => {},
    tabs: [],
    activeTabId: null,
    onTabChange: () => {},
    labels: {
      favoritesAndHistory: '收藏和历史',
      tabFavorites: '收藏',
      tabHistory: '历史',
      emptyFavorites: '暂无收藏',
      emptyHistory: '暂无历史',
      manageLibrary: '管理书签和历史',
      searchLibrary: '搜索书签和历史',
    },
    ...overrides,
  }
}

function renderNode(node: React.ReactElement) {
  const host = document.createElement('div')
  document.body.appendChild(host)
  const root = createRoot(host)
  React.act(() => {
    root.render(node)
  })
  return {
    host,
    unmount: () => {
      React.act(() => root.unmount())
      host.remove()
    },
  }
}

function ControlledWorkPanel({ onOpenChange }: { onOpenChange?: (open: boolean) => void }) {
  const [open, setOpen] = React.useState(false)
  return (
    <WorkPanel
      {...baseProps({
        favoritesDropdownOpen: open,
        onFavoritesDropdownOpenChange: (next) => {
          setOpen(next)
          onOpenChange?.(next)
        },
        favorites: [{ url: 'https://aizhs.top', title: '智汇AI' }],
      })}
    />
  )
}

describe('WorkPanel 收藏/历史下拉', () => {
  it('受控展开时通知调用方并暴露 aria 状态', () => {
    const onOpenChange = vi.fn()
    const { host, unmount } = renderNode(
      <WorkPanel
        {...baseProps({
          favoritesDropdownOpen: false,
          onFavoritesDropdownOpenChange: onOpenChange,
        })}
      />,
    )
    const trigger = host.querySelector('[aria-label="收藏和历史"]') as HTMLButtonElement
    expect(trigger.getAttribute('aria-expanded')).toBe('false')
    React.act(() => {
      trigger.dispatchEvent(new MouseEvent('click', { bubbles: true }))
    })
    expect(onOpenChange).toHaveBeenCalledWith(true)
    unmount()
  })

  it('打开后焦点进入面板并支持 Tab 在面板内循环', () => {
    const onOpenChange = vi.fn()
    const host = document.createElement('div')
    document.body.appendChild(host)
    const root = createRoot(host)
    React.act(() => {
      root.render(<ControlledWorkPanel onOpenChange={onOpenChange} />)
    })
    const trigger = host.querySelector('[aria-label="收藏和历史"]') as HTMLButtonElement
    trigger.focus()
    React.act(() => {
      trigger.dispatchEvent(new MouseEvent('click', { bubbles: true }))
    })
    expect(onOpenChange).toHaveBeenCalledWith(true)
    expect(trigger.getAttribute('aria-expanded')).toBe('true')
    const panel = host.querySelector('[role="dialog"][aria-label="收藏和历史"]') as HTMLElement
    expect(panel).not.toBeNull()
    const focusables = Array.from(
      panel.querySelectorAll<HTMLElement>('button:not([disabled]), input:not([disabled])'),
    )
    expect(document.activeElement).toBe(focusables[0])
    const last = focusables[focusables.length - 1]
    if (!last) throw new Error('收藏和历史下拉缺少可聚焦控件')
    last.focus()
    React.act(() => {
      last.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true }),
      )
    })
    expect(document.activeElement).toBe(focusables[0])
    React.act(() => root.unmount())
    host.remove()
  })

  it('关闭下拉后焦点回到触发按钮', () => {
    const host = document.createElement('div')
    document.body.appendChild(host)
    const root = createRoot(host)
    React.act(() => {
      root.render(<ControlledWorkPanel />)
    })
    const trigger = host.querySelector('[aria-label="收藏和历史"]') as HTMLButtonElement
    trigger.focus()
    React.act(() => {
      trigger.dispatchEvent(new MouseEvent('click', { bubbles: true }))
    })
    expect(host.querySelector('[role="dialog"][aria-label="收藏和历史"]')).not.toBeNull()
    React.act(() => {
      document.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }),
      )
    })
    expect(host.querySelector('[role="dialog"][aria-label="收藏和历史"]')).toBeNull()
    expect(document.activeElement).toBe(trigger)
    React.act(() => root.unmount())
    host.remove()
  })
})
