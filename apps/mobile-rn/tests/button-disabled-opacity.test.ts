import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

/**
 * 共享 Button 禁用透明度单一源回归锁。
 *
 * 立因：页面历史上散落 `btnDisabled: { opacity: 0.4 | 0.45 | 0.55 | 0.6 }`，
 * 内联 style 的优先级高于 className `opacity-50`，同一按钮出现多档深浅。
 * 共享 Button 在 style 数组最后一档按 `disabled || loading` 强制 0.5，
 * 业务层任何局部透明度覆盖都不能再改变禁用观感。
 */
const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..', '..')
const BUTTON = readFileSync(resolve(ROOT, 'packages/ui-native/src/button.tsx'), 'utf8')
const QUEUE_BAR = readFileSync(
  resolve(ROOT, 'apps/mobile-rn/src/components/ai/QueueInteractionBar.tsx'),
  'utf8',
)

describe('Button 禁用透明度单一源', () => {
  it('统一阈值 0.5 与 className opacity-50 同值', () => {
    expect(BUTTON).toMatch(/export const BUTTON_DISABLED_OPACITY = 0\.5\b/)
    expect(BUTTON).toContain("disabled && 'opacity-50'")
  })

  it('禁用/加载透明度追加在业务 style 之后，覆盖局部覆盖值', () => {
    expect(BUTTON).toContain(
      'disabled || loading ? { opacity: BUTTON_DISABLED_OPACITY } : null',
    )
    expect(BUTTON).toMatch(
      /\[baseStyle, variantStyle, style, disabledOpacityStyle\]/,
    )
    expect(BUTTON).toMatch(
      /state\.pressed \? pressedStyle : null,\s*disabledOpacityStyle,/,
    )
  })

  it('队列重排按钮的不可用态复用共享阈值，不再自写 0.4/按压档', () => {
    expect(QUEUE_BAR).toContain('BUTTON_DISABLED_OPACITY')
    expect(QUEUE_BAR).toContain('opacity: BUTTON_DISABLED_OPACITY')
    expect(QUEUE_BAR).not.toContain('opBtnMuted')
  })
})