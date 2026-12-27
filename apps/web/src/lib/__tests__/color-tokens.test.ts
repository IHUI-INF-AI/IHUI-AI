// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, it, expect } from 'vitest'
import fs from 'node:fs'
import path from 'node:path'

// 2026-07-26 修复:@theme + .dark 块已于 2026-07-23 从 globals.css 迁移到
// packages/design-tokens/src/styles/tokens.css(共享单一来源,web/extension/desktop 共用)。
// globals.css 只 @import 该文件,自身不再定义色变量。守门测试改读 tokens.css。
const TOKENS_CSS = path.resolve(
  __dirname,
  '..',
  '..',
  '..',
  '..',
  '..',
  'packages',
  'design-tokens',
  'src',
  'styles',
  'tokens.css',
)

// 核心色族:必须在 @theme(light) 与 .dark 块都有定义。
// 防止浮层透明 bug 复发(2026-07-17:popover/popover-foreground 漏定义导致 Tooltip/Popover/Dropdown 透明)。
const CORE_COLORS = [
  'background',
  'foreground',
  'card',
  'card-foreground',
  'popover',
  'popover-foreground',
  'primary',
  'primary-foreground',
  'secondary',
  'secondary-foreground',
  'muted',
  'muted-foreground',
  'accent',
  'accent-foreground',
  'destructive',
  'destructive-foreground',
  'line-divider',
  'line-container',
  'line-container-strong',
  'line-inverse',
  'line-focus',
  'line-selected',
  'line-danger',
  'success',
  'success-foreground',
  'warning',
  'warning-foreground',
  'info',
  'info-foreground',
  'sidebar',
  'sidebar-foreground',
  'sidebar-hover',
  'sidebar-active',
  'sidebar-active-hover',
]

describe('色变量守门:防浮层透明 bug 复发', () => {
  const css = fs.readFileSync(TOKENS_CSS, 'utf8')
  const themeBlock = css.match(/@theme\s*{([\s\S]*?)}/)?.[1] ?? ''
  const darkBlock = css.match(/\.dark\s*{([\s\S]*?)}/)?.[1] ?? ''

  it('核心色族在 @theme(light) 块全部有定义', () => {
    const missing: string[] = []
    for (const name of CORE_COLORS) {
      const re = new RegExp(`--color-${name}\\s*:`)
      if (!re.test(themeBlock)) missing.push(name)
    }
    expect(missing, `light @theme 缺少色变量: ${missing.join(', ')}`).toEqual([])
  })

  it('核心色族在 .dark 块全部有定义(防暗色浮层透明)', () => {
    const missing: string[] = []
    for (const name of CORE_COLORS) {
      const re = new RegExp(`--color-${name}\\s*:`)
      if (!re.test(darkBlock)) missing.push(name)
    }
    expect(missing, `dark .dark 缺少色变量: ${missing.join(', ')}`).toEqual([])
  })

  it('旧 stroke 颜色角色已并入 7 线型,不得回潮', () => {
    expect(css).not.toMatch(/--color-stroke-/)
  })

  it('popover 背景色为实色(非 transparent/未空),light 与 dark 都有值', () => {
    const lightPopover = themeBlock.match(/--color-popover:\s*([^;]+);/)?.[1]?.trim()
    const darkPopover = darkBlock.match(/--color-popover:\s*([^;]+);/)?.[1]?.trim()
    expect(lightPopover, 'light --color-popover 必须有值').toBeTruthy()
    expect(darkPopover, 'dark --color-popover 必须有值').toBeTruthy()
    expect(lightPopover, 'light popover 不可为 transparent').not.toBe('transparent')
    expect(darkPopover, 'dark popover 不可为 transparent').not.toBe('transparent')
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
