// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// @vitest-environment node

/**
 * 桌面宽视口侧栏预水合折叠兜底契约锁(2026-12-27 李总截图根治)
 *
 * 病象(李总桌面端截图):左侧栏只剩 60px 宽,却把展开态的 80px 长 logo、收起按钮、
 * 导航文字、任务列表卡片全部溢出画在 60px 盒外 —— 收起按钮正好压在 AI 面板标题
 * 「空工作区」上;AI 面板标题左侧的品牌 logo 槽还是空白方块。
 * 根因三条链,本锁逐条钉死:
 *  ① 已存 sidebar-collapsed=true 时,SSR HTML 永远按展开态输出侧栏,内联脚本只压了
 *     --sidebar-width,没有任何「按折叠条渲染展开态内容」的预水合标记 → 内联脚本必须给
 *     <html> 打 data-sidebar-prehydrate-collapsed='true';
 *  ② globals.css 的「默认拒绝」折叠兜底只写在 @media (max-width:1023px) 里,桌面宽视口
 *     没有对应规则 → 必须有不限视口、以 html 属性为作用域的同一套规则;
 *  ③ Sidebar 恢复折叠 state 后必须撤掉该标记,运行期不能留下第二套隐藏规则;
 *  ④ AI 面板 header 的 BrandIconDeferred 预水合占位是 bg-muted 空方块 → 必须直出真实 logo 图。
 */
import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const HERE = dirname(fileURLToPath(import.meta.url))
const WEB_ROOT = join(HERE, '..', '..', '..', '..')
const CSS = readFileSync(join(WEB_ROOT, 'app', 'globals.css'), 'utf8')
const LAYOUT = readFileSync(join(WEB_ROOT, 'app', 'layout.tsx'), 'utf8')
const SIDEBAR = readFileSync(join(HERE, '..', 'Sidebar.tsx'), 'utf8')
const HELPERS = readFileSync(
  join(WEB_ROOT, 'src', 'components', 'ai', 'ai-side-panel.helpers.tsx'),
  'utf8',
)

describe('桌面宽视口侧栏预水合折叠兜底(2026-12-27 截图根治)', () => {
  it('① 内联脚本只在 sidebar-collapsed=true 时打预水合折叠标记(与压窄宽度同一分支)', () => {
    expect(LAYOUT).toMatch(
      /if\(localStorage\.getItem\('sidebar-collapsed'\)==='true'\)\{d\.style\.setProperty\('--sidebar-width','\$\{rnGeometry\.sidebarCollapsedWidth\}px'\);d\.setAttribute\('data-sidebar-prehydrate-collapsed','true'\);\}/,
    )
  })

  it('② CSS 不限视口:html 标记生效时夹紧折叠宽并裁剪溢出,展开态内容不许压住 AI 面板', () => {
    expect(CSS).toMatch(
      /html\[data-sidebar-prehydrate-collapsed='true'\] aside\[data-main-sidebar\] \{\s*width:\s*var\(--sidebar-collapsed-width\);\s*min-width:\s*var\(--sidebar-collapsed-width\);\s*max-width:\s*var\(--sidebar-collapsed-width\);\s*overflow:\s*hidden;\s*\}/,
    )
  })

  it('③ CSS 复用同一套「默认拒绝」结构契约:展开专属整块隐藏 + nav 只留首图标 + 触发器居中', () => {
    expect(CSS).toMatch(
      /html\[data-sidebar-prehydrate-collapsed='true'\] aside\[data-main-sidebar\] \[data-sidebar-expanded-only\] \{\s*display:\s*none;\s*\}/,
    )
    expect(CSS).toMatch(
      /html\[data-sidebar-prehydrate-collapsed='true'\] aside\[data-main-sidebar\] nav a > :not\(svg\),\s*html\[data-sidebar-prehydrate-collapsed='true'\] aside\[data-main-sidebar\] nav button > :not\(svg\),/,
    )
    expect(CSS).toMatch(
      /html\[data-sidebar-prehydrate-collapsed='true'\] aside\[data-main-sidebar\] \[data-sidebar-header-expanded\] \{\s*justify-content:\s*center;\s*\}/,
    )
    expect(CSS).toMatch(
      /html\[data-sidebar-prehydrate-collapsed='true'\] aside\[data-main-sidebar\] \[data-sidebar-rail-trigger\] \{[^}]*justify-content:\s*center;\s*\}/,
    )
    // 预水合折叠规则必须在 @media 之外(桌面宽视口也生效):出现在 @media 块之后、大屏指挥台之前
    const at = CSS.indexOf("html[data-sidebar-prehydrate-collapsed='true']")
    expect(at).toBeGreaterThan(CSS.indexOf('@media (max-width: 1023px)'))
    expect(at).toBeLessThan(CSS.indexOf("html[data-workbench-immersive='true']"))
  })

  it('④ Sidebar 在真实折叠分支提交后才撤标记(恢复偏好前保持兜底,且不在同拍重读被持久化 effect 回写的 localStorage)', () => {
    expect(SIDEBAR).toContain("root.hasAttribute('data-sidebar-prehydrate-collapsed')")
    expect(SIDEBAR).toContain("root.removeAttribute('data-sidebar-prehydrate-collapsed')")
    expect(SIDEBAR).toContain('const savedCollapsedRef = React.useRef<boolean | null>(null)')
    expect(SIDEBAR).toContain("savedCollapsedRef.current = saved === 'true'")
    expect(SIDEBAR).toContain('if (savedCollapsedRef.current === null) return')
    expect(SIDEBAR).toMatch(
      /if \(!savedCollapsedRef\.current \|\| collapsed \|\| isNarrowViewport\) \{/,
    )
    expect(SIDEBAR).not.toMatch(/let savedCollapsed = false/)
    expect(SIDEBAR).toMatch(/\}, \[collapsed, isNarrowViewport\]\)/)
  })

  it('⑤ AI 面板品牌图标预水合占位直出真实 logo,不再留空槽', () => {
    const start = HELPERS.indexOf('function BrandIconDeferred')
    const body = HELPERS.slice(start)
    expect(body).toMatch(/src="\/images\/logo-36\.png[^"]*"/)
    expect(body).not.toContain('bg-muted')
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
