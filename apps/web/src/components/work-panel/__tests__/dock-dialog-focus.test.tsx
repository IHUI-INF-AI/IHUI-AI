// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useRef } from 'react'
import { afterEach, describe, expect, it } from 'vitest'
import { cleanup, fireEvent, render } from '@testing-library/react'
import { useDockDialogFocus } from '../use-dock-dialog-focus'

function Harness({ open }: { open: boolean }) {
  const panelRef = useRef<HTMLDivElement>(null)
  useDockDialogFocus(panelRef, open)
  return (
    <>
      <button type="button">trigger</button>
      {open ? (
        <div ref={panelRef} tabIndex={-1}>
          <button type="button">first</button>
          <button type="button">last</button>
        </div>
      ) : null}
    </>
  )
}

afterEach(cleanup)

describe('useDockDialogFocus', () => {
  it('打开后焦点进入弹层，Tab 在首尾循环，关闭后归还触发按钮', () => {
    const { getByText, rerender } = render(<Harness open={false} />)
    const trigger = getByText('trigger') as HTMLButtonElement
    trigger.focus()
    expect(document.activeElement).toBe(trigger)

    rerender(<Harness open />)
    const first = getByText('first') as HTMLButtonElement
    const last = getByText('last') as HTMLButtonElement
    expect(document.activeElement).toBe(first)

    last.focus()
    fireEvent.keyDown(document, { key: 'Tab' })
    expect(document.activeElement).toBe(first)

    first.focus()
    fireEvent.keyDown(document, { key: 'Tab', shiftKey: true })
    expect(document.activeElement).toBe(last)

    rerender(<Harness open={false} />)
    expect(document.activeElement).toBe(trigger)
  })

  it('弹层打开时焦点跑到外面，按 Tab 会拉回弹层而不是漏到背后页面', () => {
    const { getByText } = render(<Harness open />)
    const first = getByText('first') as HTMLButtonElement
    const trigger = getByText('trigger') as HTMLButtonElement
    trigger.focus()
    expect(document.activeElement).toBe(trigger)

    fireEvent.keyDown(document, { key: 'Tab' })
    expect(document.activeElement).toBe(first)
  })

  it('跳过 tabIndex=-1 与隐藏元素，焦点只在真正可见可交互控件间循环', () => {
    function HiddenHarness() {
      const panelRef = useRef<HTMLDivElement>(null)
      useDockDialogFocus(panelRef)
      return (
        <div ref={panelRef} tabIndex={-1}>
          <button type="button" tabIndex={-1}>
            roving
          </button>
          <div aria-hidden="true">
            <button type="button">aria hidden</button>
          </div>
          <div hidden>
            <button type="button">hidden attr</button>
          </div>
          <div style={{ display: 'none' }}>
            <button type="button">display none</button>
          </div>
          <button type="button">visible first</button>
          <button type="button">visible last</button>
        </div>
      )
    }
    const { getByText } = render(<HiddenHarness />)
    const first = getByText('visible first') as HTMLButtonElement
    const last = getByText('visible last') as HTMLButtonElement
    expect(document.activeElement).toBe(first)

    last.focus()
    fireEvent.keyDown(document, { key: 'Tab' })
    expect(document.activeElement).toBe(first)

    first.focus()
    fireEvent.keyDown(document, { key: 'Tab', shiftKey: true })
    expect(document.activeElement).toBe(last)
  })
})
