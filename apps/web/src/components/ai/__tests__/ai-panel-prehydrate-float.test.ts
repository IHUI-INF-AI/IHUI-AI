// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// @vitest-environment node

/**
 * 浮窗档（640–1279）AI 面板首帧直出回归锁（2026-12-20）
 *
 * 现象：页面刚打开时 AI 面板要等很久才出现。
 * 根因：SSR 已输出真实面板，但 globals.css 在 640–1279 把停靠节点 display:none，
 *      必须等客户端脚本水合后切成 float 才显形；而全站首屏脚本体积大，水合耗时明显。
 * 修法：预水合阶段直接用 CSS 把同一份真实面板按浮窗几何（左下角、45vw/88vh 收口）
 *      呈现，水合后无缝交给 .ai-float-glow + 内联矩形；浮窗档刷新默认保持展开，
 *      首次水合档位纠错不再补入场动画，避免面板先透明再淡入。
 */
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

import { describe, expect, it } from 'vitest'

function readRepo(relPath: string): string {
  return readFileSync(resolve(process.cwd(), relPath), 'utf-8')
}

const CSS = readRepo('app/globals.css')
const STORE = readRepo('src/stores/ai-panel.ts')
const PANEL = readRepo('src/components/ai/ai-side-panel.tsx')
const HELPERS = readRepo('src/components/ai/ai-side-panel.helpers.tsx')

describe('浮窗档 AI 面板预水合直出', () => {
  it('640–1279 不再隐藏真实面板，而是按浮窗几何固定定位直接显示', () => {
    const start = CSS.indexOf('@media (min-width: 640px) and (max-width: 1279px)')
    expect(start).toBeGreaterThan(-1)
    const block = CSS.slice(start, start + 1800)
    expect(block).toMatch(
      /\.ai-panel-root\[data-viewport-tablet-collapsed='true'\]:not\(\.ai-float-glow\)\s*\{[^}]*display:\s*block;/,
    )
    expect(block).toContain('position: fixed')
    expect(block).toContain('width: clamp(400px, 45vw, 480px) !important') // -- ihui-allow-important: 断言预水合浮窗宽度规则
    expect(block).toMatch(/height: min\(calc\(100dvh - 16px\)/)
    expect(block).toContain('border-radius: var(--radius-xl)')
    expect(block).toContain('box-shadow: var(--shadow-elevation-xl)')
    expect(block).not.toMatch(
      /\.ai-panel-root\[data-viewport-tablet-collapsed='true'\]:not\(\.ai-float-glow\)\s*\{\s*display:\s*none;/,
    )
  })

  it('预水合浮窗左缘跟随侧栏实际档位（≥1024 展开档 / <1024 强制 60px 折叠档）', () => {
    expect(CSS).toMatch(
      /@media \(min-width: 1024px\) and \(max-width: 1279px\) \{[^}]*\.ai-panel-root\[data-viewport-tablet-collapsed='true'\]:not\(\.ai-float-glow\)\s*\{\s*left: calc\(var\(--sidebar-width, 160px\) \+ 16px\);/,
    )
    expect(CSS).toMatch(
      /@media \(max-width: 1023px\) \{\s*\.ai-panel-root\[data-viewport-tablet-collapsed='true'\]:not\(\.ai-float-glow\)\s*\{\s*left: calc\(var\(--sidebar-collapsed-width\) \+ 16px\);/,
    )
  })

  it('rehydrate 只在手机全屏档默认收起，停靠/浮窗档默认展开', () => {
    expect(STORE).toContain("open: getPanelBucket(viewport.width) !== 'sheet'")
  })

  it('水合首次 docked→float 校正不播入场动画，防止已出现的面板被藏成透明', () => {
    expect(PANEL).toContain('suppressBootFloatFx')
    expect(PANEL).toContain("floatMode && !suppressBootFloatFx && 'ai-surface-in-mount'")
    expect(PANEL).toContain('bootModeFxSkippedRef')
  })

  it('浮窗锚点优先按侧栏实际右缘测量，避免水合时停靠面板占位把默认落点推到右边', () => {
    expect(HELPERS).toContain("document.querySelector('aside[data-main-sidebar]')")
    expect(HELPERS).toContain('sidebarRect && sidebarRect.width > 0 ? sidebarRect.right')
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
