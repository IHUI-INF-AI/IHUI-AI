// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * resolveEmptyIcon 回归锁 —— 钉死 Build 30000152 白屏事故:
 * forwardRef / memo 包裹的图标组件若被原样当 ReactNode 返回,渲染期会抛
 * "Objects are not valid as a React child"。
 *
 * 判据只看「返回值是不是合法元素」,不掺渲染环境(Hermes/release 的符号比对曾是盲区,
 * 这里也不再用 Symbol.for 比对 —— 换口径后即便符号表不同也照样成立)。
 */
import { createElement, forwardRef, isValidElement, memo, type ReactNode } from 'react'
import { describe, expect, it } from 'vitest'
import { resolveEmptyIcon, type EmptyIconFallback } from '../empty-icon'

const FALLBACK: EmptyIconFallback = { size: 32, color: '#8A8A8A', strokeWidth: 1.75 }

/** 模拟 lucide 图标:forwardRef + 吃 size/color/strokeWidth。 */
const ForwardRefIcon = forwardRef<unknown, { size?: number; color?: string; strokeWidth?: number }>(
  function ForwardRefIcon(props, _ref) {
    return createElement('svg', { width: props.size, height: props.size, stroke: props.color })
  },
)

const MemoIcon = memo(ForwardRefIcon)

const PlainFnIcon = (props: { size?: number }) =>
  createElement('svg', { width: props.size, height: props.size })

describe('resolveEmptyIcon', () => {
  it('forwardRef 组件必须转成元素(30000152 白屏根因)', () => {
    const out = resolveEmptyIcon(ForwardRefIcon, FALLBACK)
    expect(isValidElement(out)).toBe(true)
  })

  it('memo 包裹的 forwardRef 组件同样转成元素', () => {
    const out = resolveEmptyIcon(MemoIcon, FALLBACK)
    expect(isValidElement(out)).toBe(true)
  })

  it('普通函数组件转成元素', () => {
    const out = resolveEmptyIcon(PlainFnIcon, FALLBACK)
    expect(isValidElement(out)).toBe(true)
  })

  it('已经是元素时原样返回,不二次包一层', () => {
    const el = createElement(ForwardRefIcon, FALLBACK)
    expect(resolveEmptyIcon(el, FALLBACK)).toBe(el)
  })

  it('null / undefined 一律返回 null,不渲染空盒子', () => {
    expect(resolveEmptyIcon(null, FALLBACK)).toBeNull()
    expect(resolveEmptyIcon(undefined, FALLBACK)).toBeNull()
  })

  it('字符串这类纯文本图标原样透传(不走组件分支)', () => {
    expect(resolveEmptyIcon('●' as unknown as ReactNode, FALLBACK)).toBe('●')
  })

  it('转换出的元素把 fallback 三件套原样交给组件', () => {
    const out = resolveEmptyIcon(ForwardRefIcon, FALLBACK)
    if (!isValidElement<{ size?: number; color?: string; strokeWidth?: number }>(out)) {
      throw new Error('forwardRef 图标未被转成元素')
    }
    expect(out.props.size).toBe(FALLBACK.size)
    expect(out.props.color).toBe(FALLBACK.color)
    expect(out.props.strokeWidth).toBe(FALLBACK.strokeWidth)
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
