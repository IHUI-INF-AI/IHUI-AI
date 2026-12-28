// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 字体档 CSS 运行期变量的对齐锁(2026-11-28 H5 实拍回归)。
 *
 * H5 事故:`@theme static` 经 Taro 产物后只是未知 at-rule,里面的 `--text-*` 不挂根,
 * `font-size: var(--text-body)` 整条失效。修法是在 `base.css` 用真实 `:root,page` 再落一份,
 * 小程序同步脚本再按 2 倍折 rpx。这份副本必须逐档等于 `TYPE_STEPS`,否则改档只改 TS、
 * 页面却停在旧字号。锁三件事:
 *   1. 18 档 size / lineHeight / weight 全在,且值逐字等于 `TYPE_STEPS`;
 *   2. 没有多余的 `--text-*` 档(防止私造档);
 *   3. body/page 的根字号确实引用 `var(--text-body)`,不再写死 14px。
 */
import { readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

import { describe, expect, it } from 'vitest'

import { FONT_WEIGHTS, TYPE_STEPS } from '../src/index'

const ROOT = resolve(fileURLToPath(new URL('.', import.meta.url)), '../../..')
const BASE_CSS = readFileSync(join(ROOT, 'packages/design-tokens/src/styles/base.css'), 'utf8')

const kebab = (step: string): string => step.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`)

function runtimeBlock(): string {
  const match = BASE_CSS.match(/:root,\s*\npage\s*\{([\s\S]*?)\n\}/)
  if (!match) throw new Error('base.css 缺 :root,page 字体运行期变量块')
  return match[1] ?? ''
}

describe('字体 CSS 运行期变量', () => {
  it('18 档 size / lineHeight / weight 逐字等于 TYPE_STEPS', () => {
    const block = runtimeBlock()
    for (const [step, value] of Object.entries(TYPE_STEPS)) {
      const key = kebab(step)
      expect(block, `缺 --text-${key}`).toContain(`--text-${key}: ${value.size}px;`)
      expect(block, `缺 --text-${key}--line-height`).toContain(
        `--text-${key}--line-height: ${value.lineHeight}px;`,
      )
      expect(block, `缺 --text-${key}--font-weight`).toContain(
        `--text-${key}--font-weight: ${value.weight};`,
      )
    }
  })

  it('没有 TYPE_STEPS 之外的私造档', () => {
    const declared = [...runtimeBlock().matchAll(/^\s*(--text-[\w-]+):/gm)].map((m) => m[1] ?? '')
    const allowed = new Set(
      Object.keys(TYPE_STEPS).flatMap((step) => {
        const key = kebab(step)
        return [`--text-${key}`, `--text-${key}--line-height`, `--text-${key}--font-weight`]
      }),
    )
    for (const name of declared) expect(allowed.has(name), `私造档 ${name}`).toBe(true)
  })

  it('body / page 根字号引用 var(--text-body)', () => {
    expect(BASE_CSS).toMatch(/body,\s*\npage\s*\{\s*\n\s*font-size:\s*var\(--text-body/)
  })

  it('6 档字重变量逐字等于 FONT_WEIGHTS', () => {
    const block = runtimeBlock()
    for (const [name, value] of Object.entries(FONT_WEIGHTS)) {
      expect(block, `缺 --font-weight-${name}`).toContain(`--font-weight-${name}: ${value};`)
    }
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
