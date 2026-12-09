// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * FloatBox toast 的材质与可读性回归。
 *
 * 历史口径:2026-11 版按 type 的语义色实底 + 恒白前景(对齐 web sonner richColors);
 * 其后一度收到 rgba(255,255,255,0.9) 近白磨砂。2026-12-09 李总定案「提示弹窗全部统一
 * 液态玻璃」:容器底色回到与顶栏/底栏同一枚 `glass.bg` 玻璃面(半透明介质 + 受光层),
 * 语义色只保留在图标与关闭键上,正文统一主文字色。
 *
 * 为什么不是纯白卡片:玻璃是半透明介质,底色只取 `tokens.glass.bg` 这一枚语义档,受光由
 * GlassBarLighting 负责;再叠一层近实底白(#ffffff / 0.9 白)会把介质感抹平,读成一张描边纸卡。
 *
 * 判法:
 *  ① 装车证明:message 节点 color == 主文字色,容器底色 == 顶栏/底栏同一枚 glass.bg;
 *  ② 判据:语义色对白玻璃底 ≥ 4.5:1(它现在只画图标,仍要保证在白底上看得清);
 *  ③ 不变量:四种语义色都足够暗(相对亮度 < 0.2),不会糊在白玻璃上;
 *  ④ 向后兼容:FLOAT_BOX_TOAST_SURFACE 仍指向 info 面。
 */
import { describe, it, expect, vi } from 'vitest'
import { render } from '@testing-library/react'

/**
 * 本端共享的 react-native 替身只覆盖到"列表屏不跑动画"的那一格:`Animated.timing` 是
 * `() => ({ start: () => {} })`,既没有 `Easing`,`Value` 也没有 `stopAnimation` ——
 * 而 FloatBox 的滑入/滑出两条都会碰。刻意**不改共享替身**(它被 40+ 套件用,加一项就是
 * 给别人的套件换地基),在本文件内做一层"替身的替身":先取同一份实现,只补这两格。
 */
vi.mock('react-native', async (importOriginal) => {
  const rn = (await importOriginal()) as unknown as {
    Animated: { Value: new (v: number) => unknown } & Record<string, unknown>
    [k: string]: unknown
  }
  const ValueProto = rn.Animated.Value.prototype as { stopAnimation?: () => void }
  if (!ValueProto.stopAnimation) ValueProto.stopAnimation = () => {}
  return {
    ...rn,
    Easing: { out: (fn: unknown) => fn, in: (fn: unknown) => fn, cubic: {}, quad: {} },
  }
})

import {
  FLOAT_BOX_TOAST_SURFACE,
  floatBoxSurface,
  FloatBox,
  type FloatBoxType,
} from '../src/components/FloatBox'
import { tokens } from '../src/theme/active-tokens'

const WCAG_BODY_MIN = 4.5

/** #RGB / #RRGGBB → [r,g,b] */
function hexToRgb(hex: string): [number, number, number] {
  const h = hex.replace('#', '')
  const full =
    h.length === 3
      ? h
          .split('')
          .map((c) => c + c)
          .join('')
      : h
  return [
    Number.parseInt(full.slice(0, 2), 16),
    Number.parseInt(full.slice(2, 4), 16),
    Number.parseInt(full.slice(4, 6), 16),
  ]
}

function luminance(rgb: [number, number, number]): number {
  const lin = (c: number): number => {
    const s = c / 255
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4
  }
  const [r, g, b] = rgb
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b)
}

function contrast(a: [number, number, number], b: [number, number, number]): number {
  const la = luminance(a)
  const lb = luminance(b)
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05)
}

/** 颜色规范化:过一道 dummy 元素,jsdom 会把 rgba/hex 归一成同一串格式,避免格式差异染红 */
function canon(value: string): string {
  const el = document.createElement('div')
  el.style.color = value
  const out = el.style.color
  if (!out) throw new Error(`颜色无法被解析,归一化后为空: ${JSON.stringify(value)}`)
  return out
}

const TYPES: FloatBoxType[] = ['success', 'error', 'warning', 'info']

describe('FloatBox 玻璃面 × 语义色图标(白底可读)', () => {
  for (const type of TYPES) {
    it(`① 装车:${type} 的正文字色与玻璃底真的挂上了`, () => {
      const { getByText, container } = render(
        <FloatBox visible type={type} message="登录已过期,请重新登录" duration={3000} />,
      )
      const el = getByText('登录已过期,请重新登录')
      expect(el.style.color).toBe(canon(tokens.text.primary))
      // 容器底色必须是顶栏/底栏同一枚 glass.bg(半透明介质,不是自写近实底白)
      const root = container.firstElementChild as HTMLElement
      expect(canon(root.style.backgroundColor)).toBe(canon(tokens.glass.bg))
      // 全树底色清点:0.9 近白磨砂与 #ffffff 单色实底都不得回潮(否则又读成白卡)
      const allBgs = Array.from(container.querySelectorAll<HTMLElement>('[style]'))
        .map((n) => n.style.backgroundColor)
        .filter((v) => v !== '')
      expect(allBgs).not.toContain(canon('rgba(255, 255, 255, 0.9)'))
      for (const bg of allBgs) expect(bg).not.toBe('rgb(255, 255, 255)')
    })

    it(`② 判据:${type} 语义色对白底 ≥ 4.5:1`, () => {
      const ratio = contrast(hexToRgb(floatBoxSurface(type).bg), [255, 255, 255])
      expect(ratio, `type=${type} 对比 ${ratio.toFixed(2)}:1`).toBeGreaterThanOrEqual(WCAG_BODY_MIN)
    })
  }

  it('正文主文字色在白玻璃底上 ≥ 4.5:1(可读性守门)', () => {
    const ratio = contrast(hexToRgb(tokens.text.primary), [255, 255, 255])
    expect(ratio, `正文对比 ${ratio.toFixed(2)}:1`).toBeGreaterThanOrEqual(WCAG_BODY_MIN)
  })

  it('③ 不变量:四种语义色都足够暗(亮度 < 0.2),不会糊在白玻璃上', () => {
    for (const type of TYPES) {
      expect(luminance(hexToRgb(floatBoxSurface(type).bg)), `type=${type}`).toBeLessThan(0.2)
    }
  })

  it('④ 向后兼容:FLOAT_BOX_TOAST_SURFACE 仍指向 info 面', () => {
    expect(FLOAT_BOX_TOAST_SURFACE).toEqual(floatBoxSurface('info'))
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
