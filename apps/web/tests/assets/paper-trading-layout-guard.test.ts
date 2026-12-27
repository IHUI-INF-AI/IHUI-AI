// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

const webRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
const read = (relativePath: string) => fs.readFileSync(path.join(webRoot, relativePath), 'utf8')

/**
 * 量化交易大屏布局回归护栏。
 * 大屏必须固定在工作区容器高度内、只允许内部滚动，并始终按容器宽度而不是浏览器视口断点排版；
 * 任何一项退化都会导致大屏撑出工作区或覆盖顶部标签栏，在开发阶段直接判红。
 */
describe('量化交易大屏工作区容器约束', () => {
  it('统一工作区骨架提供固定边界与内部滚动原语', () => {
    const frame = read('src/components/layout/workspace-frame.tsx')
    expect(frame).toContain(
      'workspace-container relative isolate z-0 flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden',
    )
    expect(frame).toContain('min-h-0 min-w-0 flex-1 overflow-y-auto overflow-x-hidden')
    expect(frame).toContain('data-workspace-frame')
    expect(frame).toContain('data-workspace-scroll-area')

    const mainShell = read('src/components/layout/MainShell.tsx')
    expect(mainShell).toContain('flex min-h-0 flex-1 flex-col overflow-hidden')
    expect(mainShell).toContain('no-scrollbar flex min-h-0 flex-1 flex-col overflow-y-auto')
    expect(mainShell).toContain(
      '<WorkspaceErrorBoundary resetKey={pathname}>{children}</WorkspaceErrorBoundary>',
    )
    const errorBoundary = read('src/components/layout/workspace-error-boundary.tsx')
    expect(errorBoundary).toContain('data-workspace-error-fallback')
    expect(errorBoundary).toContain('这个页面暂时没有正常显示')
  })

  it('资产页模拟盘外层与量化大屏根节点均复用统一工作区骨架', () => {
    const assetsPage = read('app/(main)/assets/page.tsx')
    const paperIndex = read('src/features/assets/views/paper-trading/index.tsx')

    expect(assetsPage).toContain('<WorkspaceFrame className="p-1.5">')
    expect(assetsPage).toContain('<PaperTradingView />')
    expect(paperIndex).toContain(
      '<WorkspaceFrame className="rounded-xl bg-[#07111f] text-slate-100">',
    )
  })

  it('大屏使用内部滚动容器与容器查询自适应网格，不使用视口断点撑宽', () => {
    const bigScreen = read('src/features/assets/views/paper-trading/big-screen.tsx')
    const liveFloor = read('src/features/assets/views/paper-trading/live-floor.tsx')
    const radar = read('src/features/assets/views/paper-trading/global-stock-radar.tsx')
    const globals = read('app/globals.css')

    expect(bigScreen).toContain(
      '<WorkspaceScrollArea className="quant-workspace-scroll bg-[#07111f] text-slate-100">',
    )
    expect(bigScreen).not.toContain(
      'min-h-0 min-w-0 flex-1 overflow-y-auto overflow-x-hidden bg-[#07111f] p-3 text-slate-100 lg:p-4',
    )
    expect(bigScreen).toContain('quant-bigscreen-content mx-auto w-full min-w-0')
    expect(bigScreen).toContain('createPortal(overlay, document.body)')
    expect(liveFloor).toContain('quant-live-main-grid grid min-w-0 gap-3')
    expect(liveFloor).toContain('quant-live-agents-grid grid gap-2')
    expect(radar).toContain('quant-stock-movers-grid grid gap-2.5')
    expect(globals).toContain('.workspace-container {')
    expect(globals).toContain('container-name: workspace')
    expect(globals).toContain('@container workspace')
    expect(globals).toContain('.quant-bigscreen-content {')
    expect(globals).toMatch(/container-type:\s*inline-size/)
    expect(globals).toContain('@container quant-bigscreen')
    expect(globals).toContain('minmax(0, 1.05fr) minmax(0, 1.15fr) minmax(0, 0.95fr)')
    expect(globals).toContain('.quant-decision-grid')
    expect(globals).toContain('.quant-bottom-grid')
    expect(globals).toContain('.quant-stock-results-grid')
  })

  it('工作区内页面不跟随浏览器视口断点，全部按容器宽度自适应', () => {
    const dir = path.join(webRoot, 'src/features/assets/views/paper-trading')
    const files = fs.readdirSync(dir).filter((name) => name.endsWith('.tsx'))
    const viewportBreakpoint = /\b(?:sm|md|lg|xl|2xl):/
    for (const name of files) {
      const source = fs.readFileSync(path.join(dir, name), 'utf8')
      expect(source, `${name} 不应再使用视口断点类`).not.toMatch(viewportBreakpoint)
    }
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
