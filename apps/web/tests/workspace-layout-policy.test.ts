// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

const webRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const roots = ['app/(main)', 'src/features']
const budgetPath = path.join(webRoot, 'tests/fixtures/workspace-layout-budget.json')

const VIEWPORT_BREAKPOINT = /\b(?:sm|md|lg|xl|2xl|max-sm|max-md|max-lg|max-xl):/g
const WIDE_MIN_WIDTH = /min-w-\[(?:[5-9]\d\d|\d{4,})px\]/g
const SCREEN_VIEWPORT = /\b(?:min-h-screen|h-screen|w-screen|min-w-screen)\b/g

interface LayoutBudget {
  breakpoints: number
  wideMinWidths: number
  screenViewport: number
}

function walk(dir: string, out: string[] = []): string[] {
  if (!fs.existsSync(dir)) return out
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) {
      if (entry.name === 'node_modules' || entry.name === '__tests__') continue
      walk(full, out)
    } else if (/\.(tsx?|jsx?)$/.test(entry.name) && !/\.(test|spec)\./.test(entry.name)) {
      out.push(full)
    }
  }
  return out
}

function countMatches(source: string, pattern: RegExp): number {
  return source.match(pattern)?.length ?? 0
}

function scanWorkspaceLayout(): Record<string, LayoutBudget> {
  const budget: Record<string, LayoutBudget> = {}
  for (const root of roots) {
    for (const file of walk(path.join(webRoot, root))) {
      const source = fs.readFileSync(file, 'utf8')
      const entry: LayoutBudget = {
        breakpoints: countMatches(source, VIEWPORT_BREAKPOINT),
        wideMinWidths: countMatches(source, WIDE_MIN_WIDTH),
        screenViewport: countMatches(source, SCREEN_VIEWPORT),
      }
      if (entry.breakpoints || entry.wideMinWidths || entry.screenViewport) {
        budget[path.relative(webRoot, file).split(path.sep).join('/')] = entry
      }
    }
  }
  return Object.fromEntries(Object.entries(budget).sort(([a], [b]) => a.localeCompare(b)))
}

function readBudget(): Record<string, LayoutBudget> {
  if (!fs.existsSync(budgetPath)) return {}
  return JSON.parse(fs.readFileSync(budgetPath, 'utf8')) as Record<string, LayoutBudget>
}

describe('全站工作区布局守门', () => {
  it('工作区页面与业务视图不得新增视口断点、固定大宽度和整屏视口高度', () => {
    const current = scanWorkspaceLayout()
    if (process.env.UPDATE_WORKSPACE_LAYOUT_BUDGET === '1') {
      fs.writeFileSync(budgetPath, `${JSON.stringify(current, null, 2)}\n`)
      return
    }

    const budget = readBudget()
    const regressions: string[] = []
    for (const [file, counts] of Object.entries(current)) {
      const allowed = budget[file] ?? { breakpoints: 0, wideMinWidths: 0, screenViewport: 0 }
      if (counts.breakpoints > allowed.breakpoints) {
        regressions.push(
          `${file} 新增视口断点 ${counts.breakpoints - allowed.breakpoints} 处（应为容器查询）`,
        )
      }
      if (counts.wideMinWidths > allowed.wideMinWidths) {
        regressions.push(
          `${file} 新增固定大宽度 ${counts.wideMinWidths - allowed.wideMinWidths} 处（请改用 max-w-full / min-w-0）`,
        )
      }
      if (counts.screenViewport > allowed.screenViewport) {
        regressions.push(
          `${file} 新增整屏视口高度 ${counts.screenViewport - allowed.screenViewport} 处（工作区高度应由容器约束）`,
        )
      }
    }
    expect(regressions, regressions.join('\n')).toEqual([])
  })

  it('工作区工具栏复用统一组件，量化大屏不再自拼顶部栏布局', () => {
    const frame = fs.readFileSync(
      path.join(webRoot, 'src/components/layout/workspace-frame.tsx'),
      'utf8',
    )
    const paperIndex = fs.readFileSync(
      path.join(webRoot, 'src/features/assets/views/paper-trading/index.tsx'),
      'utf8',
    )
    expect(frame).toContain('export function WorkspaceToolbar')
    expect(frame).toContain('data-workspace-toolbar')
    expect(frame).toContain('sticky top-0 z-20')
    expect(paperIndex).toContain('<WorkspaceToolbar')
    expect(paperIndex).toContain('quant-workspace-header')
  })

  it('使用 WorkspaceScrollArea 的页面必须处于 WorkspaceFrame 承载链内，禁止裸用滚动区', () => {
    const offenders: string[] = []
    const scanRoots = ['app/(main)', 'src/features', 'src/components']
    const files: Array<{ relative: string; source: string }> = []
    for (const root of scanRoots) {
      for (const file of walk(path.join(webRoot, root))) {
        const relative = path.relative(webRoot, file).split(path.sep).join('/')
        if (relative === 'src/components/layout/workspace-frame.tsx') continue
        files.push({ relative, source: fs.readFileSync(file, 'utf8') })
      }
    }
    for (const { relative, source } of files) {
      const usesScrollArea = /<WorkspaceScrollArea\b/.test(source)
      const usesFrame = /<WorkspaceFrame\b/.test(source)
      if (/data-workspace-scroll-area/.test(source)) {
        offenders.push(
          `${relative} 直接手写 data-workspace-scroll-area（应由 WorkspaceScrollArea 提供）`,
        )
      }
      if (!usesScrollArea || usesFrame) continue
      // 子组件可以只渲染滚动区，但必须在同目录存在引用它的 WorkspaceFrame 宿主（如 index.tsx）。
      const base = relative
        .split('/')
        .pop()!
        .replace(/\.(tsx?|jsx?)$/, '')
      const dir = relative.slice(
        0,
        relative.length - base.length - relative.split('/').pop()!.length,
      )
      const hasFrameHost = files.some(
        (other) =>
          other.relative !== relative &&
          other.relative.startsWith(dir) &&
          other.source.includes('<WorkspaceFrame') &&
          new RegExp(`from ['"]\\./${base}['"]`).test(other.source),
      )
      if (!hasFrameHost) {
        offenders.push(`${relative} 使用了 WorkspaceScrollArea 但不在 WorkspaceFrame 承载链内`)
      }
    }
    expect(offenders, offenders.join('\n')).toEqual([])
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
