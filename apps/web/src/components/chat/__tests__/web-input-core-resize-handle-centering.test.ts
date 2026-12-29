// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
/**
 * AI 输入卡顶部拖拽手柄中线回归锁(2026-12-11 立)
 *
 * 病象(用户反馈):「ai输入框上方的那个上下拉伸的拖拽手柄 怎么没有跟ai输入框描边的线居中
 * 呢 现在有点往上偏了」—— 实测手柄中线比 1px 描边中心高 0.5px(100% 缩放下即 1 物理像素)。
 *
 * 不变量:手柄中线 == 输入卡顶边描边的中心线。
 *   手柄高 6px(h-1.5)⇒ 半高 3px;描边 1px ⇒ 半宽 0.5px;
 *   定位父级是内容盒,其顶边已在描边内侧 1px ⇒ top = -(3 + 0.5) = -3.5px。
 *   -top-1(-4px)会多抬 0.5px,正是本次病象。
 *
 * 为什么读源码而不渲染:jsdom 没有排版引擎,量不到像素;className 是编译期字面量,
 * 锁住"高度与偏移必须成对"这一条算式,改尺寸的人会被这里拦下并要求同步改 top。
 */
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

import { describe, expect, it } from 'vitest'

const HERE = dirname(fileURLToPath(import.meta.url))
const CORE_SRC = readFileSync(join(HERE, '..', 'web-input-core.tsx'), 'utf8')
const SHELL_SRC = readFileSync(join(HERE, '..', 'composer-frame.tsx'), 'utf8')

function handleClassName(source: string): string {
  const at = source.indexOf('data-testid="composer-resize-handle"')
  expect(at, 'web-input-core 必须保留 composer-resize-handle 这个定位锚点').toBeGreaterThan(-1)
  const m = source.slice(at).match(/className="([^"]+)"/)
  expect(m, '手柄必须带 className').not.toBeNull()
  const cls = m?.[1]
  if (cls === undefined) throw new Error('手柄必须带 className')
  return cls
}

function tokenize(className: string): string[] {
  return className
    .trim()
    .split(/\s+/)
    .map((t) => t.replace(/^['"`]|['"`]$/g, ''))
}

describe('AI 输入卡拖拽手柄:中线必须压在 1px 描边的中心', () => {
  const cls = handleClassName(CORE_SRC)
  const tokens = tokenize(cls)

  it('手柄仍是 6px 高(h-1.5),偏移仍是 -3.5px(3px 半高 + 0.5px 半描边)', () => {
    expect(tokens, '手柄高度档位变了就必须同步重算 top').toContain('h-1.5')
    expect(tokens, 'top 必须用与 h-1.5 配套的 -3.5px').toContain('top-[-3.5px]')
  })

  it('不得回退到 -top-1(-4px:比描边中心高 0.5px,就是这次的病象)', () => {
    expect(tokens).not.toContain('-top-1')
  })

  it('算术锁:半高 3 + 描边半宽 0.5 = 3.5', () => {
    const height = 1.5 * 4 // Tailwind spacing 0.25rem = 4px
    const border = 1
    expect(height / 2 + border / 2).toBe(3.5)
  })

  it('输入卡外壳仍是 1px 描边档(border),否则上面的半宽要跟着变', () => {
    const at = SHELL_SRC.indexOf('ai-input-shell flex flex-col')
    expect(at).toBeGreaterThan(-1)
    const shellClass = SHELL_SRC.slice(at, at + 160)
    expect(shellClass).toContain('border')
    expect(shellClass).not.toContain('border-2')
  })
})
