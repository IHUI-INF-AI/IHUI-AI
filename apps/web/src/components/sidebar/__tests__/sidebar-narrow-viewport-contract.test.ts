// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// @vitest-environment node

/**
 * 侧栏窄视口契约锁(2026-11-29 根治)
 *
 * 病象:web 在手机尺寸(DevTools 390/375)时,左侧侧边栏整条消失,
 * 60px 条底部那排动作按钮自然也不在 —— 用户原话「收回态下面不显示按钮,一片空白」。
 * 根因不是按钮组件坏了,而是 CSS 里 2026-09-05 留下的「手机 <640px 整条 display:none」
 * 第三档:宽度规则管 640-1023,JS 的 collapsed 判据也只管 640-1023,手机就掉出了体系。
 *
 * 本锁钉四件事,任何一条被改回去都会红:
 *  ① 任何媒体查询里都不许再出现 `aside[data-viewport-collapsed='true'] { display:none }`;
 *  ② CSS 的折叠条宽度规则必须是**单一断点** `(max-width: 1023px)`(不再带 min-width:640px 下界);
 *  ③ JS 判据与 CSS 同源:Sidebar 必须用 `useMediaQuery('(max-width: 1023px)')`;
 *  ④ 手机上的 AI 全屏面必须让开折叠条宽度,否则侧栏虽常驻也会被面板整块盖住。
 */
import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const HERE = dirname(fileURLToPath(import.meta.url))
const WEB_ROOT = join(HERE, '..', '..', '..', '..')
const CSS = readFileSync(join(WEB_ROOT, 'app', 'globals.css'), 'utf8')
const SIDEBAR = readFileSync(join(HERE, '..', 'Sidebar.tsx'), 'utf8')
const GLOBAL_SHELL = readFileSync(join(HERE, '..', '..', 'layout', 'GlobalShell.tsx'), 'utf8')

describe('侧栏窄视口契约(手机不得整条消失)', () => {
  it('① 任何媒体查询都不许把桌面侧栏 display:none', () => {
    expect(CSS, '「手机 <640px 隐藏侧栏」这一档会把底部动作按钮一起藏掉,禁止回归').not.toMatch(
      /aside\[data-viewport-collapsed='true'\]\s*\{\s*display:\s*none/,
    )
  })

  it('② 折叠条宽度由单一断点 (max-width: 1023px) 决定,且手机落在同一档', () => {
    expect(CSS).toMatch(
      /@media \(max-width: 1023px\) \{\s*\n\s*aside\[data-viewport-collapsed='true'\] \{/,
    )
    // 单一断点 ⇒ 不许再出现带 640px 下界的"平板专用"宽度规则
    expect(CSS).not.toMatch(/@media \(min-width: 640px\) and \(max-width: 1023px\)/)
  })

  it('③ JS 判据与 CSS 同源(useMediaQuery max-width: 1023px)', () => {
    expect(SIDEBAR).toContain("useMediaQuery('(max-width: 1023px)')")
    expect(SIDEBAR).toContain('collapsed || isNarrowViewport')
  })

  it('④ 手机端 AI 全屏面让开折叠条宽度,不覆盖左侧栏', () => {
    expect(CSS).toMatch(
      /@media \(max-width: 639px\) \{[\s\S]{0,300}?\.ai-panel-root\.fixed\.inset-0 \{\s*left: var\(--sidebar-collapsed-width\);/,
    )
  })

  it('⑤ 640–1023 收回态保留拉出按钮（打开抽屉）；<640 与顶栏汉堡二选一不重复', () => {
    expect(SIDEBAR).toContain("useMediaQuery('(max-width: 639px)')")
    expect(SIDEBAR).toContain('const canToggleCollapsed = !isPhoneViewport')
    expect(SIDEBAR).toContain('onToggleCollapse={handleToggleCollapse}')
    expect(SIDEBAR).toContain('canToggle={canToggleCollapsed}')
    expect(SIDEBAR).toContain('onOpenMobile?.()')
    expect(GLOBAL_SHELL).toContain('onOpenMobile={handleOpenMobile}')
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
