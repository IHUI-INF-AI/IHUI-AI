// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

import { describe, expect, it } from 'vitest'

import { moveMenuFocus } from '../menu-arrow-keys'

function makeMenu() {
  const menu = document.createElement('div')
  const first = document.createElement('button')
  first.textContent = '派活'
  const disabled = document.createElement('button')
  disabled.textContent = '复制（禁用）'
  disabled.disabled = true
  const ariaDisabled = document.createElement('button')
  ariaDisabled.textContent = '删除（禁用）'
  ariaDisabled.setAttribute('aria-disabled', 'true')
  const last = document.createElement('button')
  last.textContent = '查看履历'
  for (const item of [first, disabled, ariaDisabled, last]) {
    item.setAttribute('role', 'menuitem')
  }
  menu.append(first, disabled, ariaDisabled, last)
  document.body.append(menu)
  return { menu, first, disabled, ariaDisabled, last }
}

describe('moveMenuFocus', () => {
  it('方向键循环时跳过 disabled 与 aria-disabled 的菜单项', () => {
    const { menu, first, disabled, ariaDisabled, last } = makeMenu()
    try {
      first.focus()
      expect(moveMenuFocus(menu, 'ArrowDown')).toBe(true)
      expect(document.activeElement).toBe(last)
      expect(document.activeElement).not.toBe(disabled)
      expect(document.activeElement).not.toBe(ariaDisabled)

      expect(moveMenuFocus(menu, 'ArrowDown')).toBe(true)
      expect(document.activeElement).toBe(first)

      expect(moveMenuFocus(menu, 'ArrowUp')).toBe(true)
      expect(document.activeElement).toBe(last)
    } finally {
      menu.remove()
    }
  })

  it('焦点还在触发按钮上时，ArrowDown 进首项、ArrowUp 进末项', () => {
    const { menu, first, last } = makeMenu()
    const trigger = document.createElement('button')
    document.body.append(trigger)
    try {
      trigger.focus()
      expect(moveMenuFocus(menu, 'ArrowDown')).toBe(true)
      expect(document.activeElement).toBe(first)

      trigger.focus()
      expect(moveMenuFocus(menu, 'ArrowUp')).toBe(true)
      expect(document.activeElement).toBe(last)
    } finally {
      trigger.remove()
      menu.remove()
    }
  })

  it('Home / End 跳首尾，非导航键不处理', () => {
    const { menu, first, last } = makeMenu()
    try {
      first.focus()
      expect(moveMenuFocus(menu, 'End')).toBe(true)
      expect(document.activeElement).toBe(last)
      expect(moveMenuFocus(menu, 'Home')).toBe(true)
      expect(document.activeElement).toBe(first)
      expect(moveMenuFocus(menu, 'Enter')).toBe(false)
    } finally {
      menu.remove()
    }
  })
})
