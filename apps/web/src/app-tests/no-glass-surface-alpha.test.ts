// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
// @ts-expect-error 无类型 JS 扫描器;与生产构建前置守门共用同一份实现
import { scanSurfaceAlpha } from '../../../../scripts/lib/no-glass-scan.mjs'

const here = path.dirname(fileURLToPath(import.meta.url))
const repoRoot = path.resolve(here, '..', '..', '..', '..')

/**
 * 结构面实底守卫(2026-12-05 立,2026-12-31 并入统一去玻璃判据)。
 *
 * 只允许交互态与遮罩使用 alpha;`bg-card` / `bg-background` / `bg-popover` /
 * `bg-shell-panel` / `bg-master-*` 等结构面一律锁成实底,防止重新出现“浅玻璃”。
 * 覆盖全部产品面(Web / 共享组件 / 浏览器扩展 / RN / 小程序 / 桌面内嵌页),
 * 扫描口径由 scripts/lib/no-glass-scan.mjs 的 scanSurfaceAlpha 单一维护。
 */
describe('结构面不允许半透明玻璃底', () => {
  it('全部产品面结构面只允许实底,alpha 仅限交互态与遮罩', () => {
    const violations = scanSurfaceAlpha(repoRoot)
    expect(violations, `结构面仍带半透明底:\n${violations.join('\n')}`).toEqual([])
  })

  it('结构面 CSS 令牌定义本身也不允许透明取值', () => {
    const fixture = mkdtempSync(path.join(tmpdir(), 'no-glass-token-'))
    try {
      mkdirSync(path.join(fixture, 'apps/web/app'), { recursive: true })
      writeFileSync(
        path.join(fixture, 'apps/web/app/fixture.css'),
        [
          ':root { --color-card: #ffffff; --color-background: var(--custom-bg); }',
          "html.dark { --color-shell-panel: color-mix(in srgb, #1a1a1a 94%, transparent); }",
          '.ok { --color-sidebar: rgba(0, 0, 0, 0.88); --panel: rgba(21, 26, 36, 0.92); }',
          '.safe { --panel-soft: rgba(255, 255, 255, 0.04); }',
        ].join('\n'),
      )
      const tokenViolations = scanSurfaceAlpha(fixture).filter((item: string) =>
        item.includes('结构面令牌半透明'),
      )
      expect(tokenViolations).toEqual([
        'apps/web/app/fixture.css:2 [结构面令牌半透明] --color-shell-panel: color-mix(in srgb, #1a1a1a 94%, transparent)',
        'apps/web/app/fixture.css:3 [结构面令牌半透明] --color-sidebar: rgba(0, 0, 0, 0.88)',
        'apps/web/app/fixture.css:3 [结构面令牌半透明] --panel: rgba(21, 26, 36, 0.92)',
      ])
    } finally {
      rmSync(fixture, { recursive: true, force: true })
    }
  })

  it('浮层/提示标签的直接 rgba 与 color-mix 近实心底必须改为实色', () => {
    const fixture = mkdtempSync(path.join(tmpdir(), 'no-glass-floating-'))
    try {
      mkdirSync(path.join(fixture, 'apps/api/src'), { recursive: true })
      writeFileSync(
        path.join(fixture, 'apps/api/src/fixture.ts'),
        [
          'const css = `',
          '.tip{background:rgba(18,20,24,.94)}',
          '.badge{background:color-mix(in srgb,var(--x) 94%,transparent)}',
          '.mask{position:fixed;inset:0;background:rgba(0,0,0,.9)}',
          '`',
        ].join('\n'),
      )
      const floatingViolations = scanSurfaceAlpha(fixture).filter((item: string) =>
        item.includes('浮层背景近实心半透明'),
      )
      expect(floatingViolations).toEqual([
        'apps/api/src/fixture.ts:2 [浮层背景近实心半透明] background:rgba(18,20,24,.94)',
        'apps/api/src/fixture.ts:3 [浮层背景近实心半透明] background:color-mix(in srgb,var(--x) 94%,transparent)',
      ])
    } finally {
      rmSync(fixture, { recursive: true, force: true })
    }
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
