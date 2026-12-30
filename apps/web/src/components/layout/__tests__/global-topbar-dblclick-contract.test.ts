// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// @vitest-environment node

/**
 * 顶栏双击 → 最大化/还原 契约锁(2026-12-30 李总实报"双击顶栏直接缩回任务栏"根治)
 *
 * 病象:双击顶栏不是 Windows 标准的最大化/还原,而是缩到任务栏 —— 2026-12-09 曾按当时反馈
 * 把双击做成最小化,12-30 李总要求改回最大化/还原(与右上角最大化按钮同一行为)。
 * 钉住四件事,防止再被改回"最小化"或退回 Tauri drag.js 的默认 toggle:
 *  ① 捕获阶段判双击命中后调用的必须是 toggleMaximizeWindow(单一真相源),不是 minimizeWindow;
 *  ② 命中后必须 stopPropagation + preventDefault 掐掉 drag.js 的第二次 internal_toggle_maximize;
 *  ③ 命中范围仍是"整条顶栏减按钮/输入类控件"(clientY ≤ 顶栏下沿,排除表不含标签 a);
 *  ④ 右上角最大化按钮与顶栏双击共用同一个 toggleMaximizeWindow。
 */
import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const HERE = dirname(fileURLToPath(import.meta.url))
const GLOBAL_TOPBAR = readFileSync(join(HERE, '..', 'GlobalTopBar.tsx'), 'utf8')

const effectStart = GLOBAL_TOPBAR.indexOf('const onMouseDownCapture = (e: MouseEvent) => {')
const addLine = "document.addEventListener('mousedown', onMouseDownCapture, true)"
const effectEnd = GLOBAL_TOPBAR.indexOf(addLine)
const DBLCLICK_EFFECT =
  effectStart >= 0 && effectEnd > effectStart
    ? GLOBAL_TOPBAR.slice(effectStart, effectEnd + addLine.length)
    : ''

describe('顶栏双击 → 最大化/还原(契约锁)', () => {
  it('① 双击回调调 toggleMaximizeWindow 并同步最大化图标态,不再调 minimizeWindow', () => {
    expect(DBLCLICK_EFFECT).not.toBe('')
    expect(DBLCLICK_EFFECT).toContain('void toggleMaximizeWindow()')
    expect(DBLCLICK_EFFECT).toMatch(/\.then\(\(next\) => setIsMaximized\(next\)\)/)
    expect(DBLCLICK_EFFECT).not.toContain('minimizeWindow')
    // 文件里唯一一次 minimizeWindow() 调用属于右上角最小化按钮 handleMinimize
    expect(GLOBAL_TOPBAR.match(/minimizeWindow\(/g)?.length ?? 0).toBe(1)
  })

  it('② 命中后掐断 Tauri drag.js 的第二次 mousedown,不产生"拖拽接管+来回最大最小抵消"', () => {
    expect(DBLCLICK_EFFECT).toContain('e.stopPropagation()')
    expect(DBLCLICK_EFFECT).toContain('e.preventDefault()')
    expect(DBLCLICK_EFFECT).toContain(addLine)
  })

  it('③ 命中范围=整条顶栏减真控件(clientY ≤ 顶栏下沿,排除表不含 a 标签)', () => {
    expect(DBLCLICK_EFFECT).toContain('if (e.clientY > barRect.bottom) {')
    // 2026-12-30:落在顶栏外/真控件上时必须清掉上一枚按下记录,否则陈旧配对会误触双击。
    expect(DBLCLICK_EFFECT).toContain('lastTopbarPressRef.current = null')
    expect(DBLCLICK_EFFECT).toContain('target.closest(TOP_BAR_DOUBLE_CLICK_EXCLUDE)')
    const excludeMatch = GLOBAL_TOPBAR.match(
      /const TOP_BAR_DOUBLE_CLICK_EXCLUDE =\s*\n?\s*'([^']*)'/,
    )
    expect(excludeMatch?.[1] ?? '').toBe(
      'button, input, textarea, select, [role="button"], [data-topbar-dblclick-skip]',
    )
    expect(excludeMatch?.[1] ?? '').not.toMatch(/(^|[\s,])a([\s,]|$)/)
  })

  it('④ 右上角最大化按钮与顶栏双击共用 toggleMaximizeWindow(单一真相源)', () => {
    expect(DBLCLICK_EFFECT).toContain('toggleMaximizeWindow')
    const start = GLOBAL_TOPBAR.indexOf('const handleToggleMax = async () => {')
    const end = GLOBAL_TOPBAR.indexOf('const handleClose = async () => {')
    expect(start).toBeGreaterThan(-1)
    expect(end).toBeGreaterThan(start)
    expect(GLOBAL_TOPBAR.slice(start, end)).toContain('await toggleMaximizeWindow()')
  })

  it('⑤ 等待第二次物理按键松开后再最大化,且顶栏/侧栏头部不再挂原生 drag-region', () => {
    // 2026-12-30 真实鼠标实测:第二次按下仍按着时发 SC_MAXIMIZE 会被系统吞掉,
    // 必须在 mouseup 后(或合成事件 buttons===0)再切;否则窗口原地不动。
    expect(DBLCLICK_EFFECT).toContain('if (e.buttons === 0)')
    expect(DBLCLICK_EFFECT).toContain("window.addEventListener('mouseup', fire, true)")
    // Tauri drag.js 的首次 mousedown 同步 start_dragging 模态循环会堵主线程 IPC,
    // 且其第二次 internal_toggle_maximize 走 tao apply_diff 会把主窗 SW_HIDE。
    // 顶栏/标签条/侧栏头部必须统一走共享 makeWindowDragHandler(首次位移 >3px)。
    const tags = readFileSync(join(HERE, '..', 'TagsView.tsx'), 'utf8')
    const sidebar = readFileSync(join(HERE, '..', '..', 'sidebar', 'SidebarHeader.tsx'), 'utf8')
    for (const src of [GLOBAL_TOPBAR, tags, sidebar]) {
      // 只允许注释里出现说明文字,不允许 JSX 属性 data-tauri-drag-region 残留
      expect(src).not.toMatch(/^\s*data-tauri-drag-region\s*$/m)
      expect(src).not.toMatch(/\sdata-tauri-drag-region(?=[\s/>])/)
    }
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
