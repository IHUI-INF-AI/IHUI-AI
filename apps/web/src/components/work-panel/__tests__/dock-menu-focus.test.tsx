// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useRef, useState } from 'react'
import { afterEach, describe, expect, it } from 'vitest'
import { cleanup, fireEvent, render } from '@testing-library/react'
import { useDockMenuFocus } from '../use-dock-menu-focus'

function Harness() {
  const [open, setOpen] = useState(false)
  const menuRef = useRef<HTMLDivElement>(null)
  useDockMenuFocus(menuRef, open, () => setOpen(false))
  return (
    <>
      <button type="button" onClick={() => setOpen(true)}>
        trigger
      </button>
      {open ? (
        <div ref={menuRef} role="menu" aria-label="工具">
          <button type="button" role="menuitem">
            one
          </button>
          <button type="button" role="menuitem" disabled>
            disabled
          </button>
          <button type="button" role="menuitem">
            two
          </button>
          <button type="button" role="menuitem">
            three
          </button>
        </div>
      ) : null}
    </>
  )
}

afterEach(cleanup)

describe('useDockMenuFocus', () => {
  it('打开后聚焦首个可用项，方向键与 Home/End 循环导航并跳过禁用项', () => {
    const { getByText } = render(<Harness />)
    const trigger = getByText('trigger') as HTMLButtonElement
    trigger.focus()
    fireEvent.click(trigger)

    const one = getByText('one') as HTMLButtonElement
    const two = getByText('two') as HTMLButtonElement
    const three = getByText('three') as HTMLButtonElement
    expect(document.activeElement).toBe(one)

    fireEvent.keyDown(document, { key: 'ArrowDown' })
    expect(document.activeElement).toBe(two)
    fireEvent.keyDown(document, { key: 'ArrowDown' })
    expect(document.activeElement).toBe(three)
    fireEvent.keyDown(document, { key: 'ArrowDown' })
    expect(document.activeElement).toBe(one)
    fireEvent.keyDown(document, { key: 'ArrowUp' })
    expect(document.activeElement).toBe(three)
    fireEvent.keyDown(document, { key: 'Home' })
    expect(document.activeElement).toBe(one)
    fireEvent.keyDown(document, { key: 'End' })
    expect(document.activeElement).toBe(three)
  })

  it('按 Tab 关闭菜单并把焦点归还触发按钮', () => {
    const { getByText, queryByRole } = render(<Harness />)
    const trigger = getByText('trigger') as HTMLButtonElement
    trigger.focus()
    fireEvent.click(trigger)
    expect(queryByRole('menu')).toBeTruthy()

    fireEvent.keyDown(document, { key: 'Tab' })
    expect(queryByRole('menu')).toBeNull()
    expect(document.activeElement).toBe(trigger)
  })
})
