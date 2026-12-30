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
const GLOBAL_SHELL = readFileSync(
  join(WEB_ROOT, 'src', 'components', 'layout', 'GlobalShell.tsx'),
  'utf8',
)
const PREF = readFileSync(join(WEB_ROOT, 'src', 'lib', 'sidebar-preference.ts'), 'utf8')
const HELPERS = readFileSync(
  join(WEB_ROOT, 'src', 'components', 'ai', 'ai-side-panel.helpers.tsx'),
  'utf8',
)
const BRAND_DEFERRED = readFileSync(
  join(WEB_ROOT, 'src', 'components', 'ai', 'brand-icon-deferred.tsx'),
  'utf8',
)
const MODEL_SELECTOR_PARTS = readFileSync(
  join(WEB_ROOT, 'src', 'components', 'chat', 'model-selector-parts.tsx'),
  'utf8',
)
const USER_ROW = readFileSync(join(HERE, '..', 'SidebarUserRow.tsx'), 'utf8')

describe('桌面宽视口侧栏折叠根治(2026-12-27 服务端首屏 + 预水合兜底)', () => {
  it('① 内联脚本兜底:localStorage 旧偏好回写 cookie,折叠时(含只有 cookie)压窄宽度并打预水合折叠标记', () => {
    expect(LAYOUT).toContain("localStorage.getItem('sidebar-collapsed')")
    expect(LAYOUT).toContain("document.cookie='sidebar-collapsed='+_sl")
    expect(LAYOUT).toContain('sidebar-collapsed=(true|false)')
    expect(LAYOUT).toMatch(
      /if\(_sc==='true'\|\|\(_sc===null&&_sl==='true'\)\)\{d\.style\.setProperty\('--sidebar-width','\$\{rnGeometry\.sidebarCollapsedWidth\}px'\);d\.setAttribute\('data-sidebar-prehydrate-collapsed','true'\);\}/,
    )
  })

  it('② CSS 不限视口:html 标记生效时夹紧折叠宽并裁剪溢出,展开态内容不许压住 AI 面板', () => {
    expect(CSS).toMatch(
      /html\[data-sidebar-prehydrate-collapsed='true'\] aside\[data-main-sidebar\] \{\s*width:\s*var\(--sidebar-collapsed-width\);\s*min-width:\s*var\(--sidebar-collapsed-width\);\s*max-width:\s*var\(--sidebar-collapsed-width\);\s*overflow:\s*hidden;\s*\}/,
    )
  })

  it('③ CSS 复用同一套「默认拒绝」结构契约:展开专属整块隐藏 + nav 只留首图标 + 触发器居中', () => {
    // 选择器可能被 Prettier 折行（2026-12-30 实测工作区版本已折行导致旧正则误红），
    // 所以选择器段之间一律用 \s+ 匹配，不绑定单行排版。
    expect(CSS).toMatch(
      /html\[data-sidebar-prehydrate-collapsed='true'\]\s+aside\[data-main-sidebar\]\s+\[data-sidebar-expanded-only\]\s*\{\s*display:\s*none;\s*\}/,
    )
    expect(CSS).toMatch(
      /html\[data-sidebar-prehydrate-collapsed='true'\]\s+aside\[data-main-sidebar\]\s+nav\s+a\s*>\s*:not\(svg\),\s*html\[data-sidebar-prehydrate-collapsed='true'\]\s+aside\[data-main-sidebar\]\s+nav\s+button\s*>\s*:not\(svg\),/,
    )
    expect(CSS).toMatch(
      /html\[data-sidebar-prehydrate-collapsed='true'\]\s+aside\[data-main-sidebar\]\s+\[data-sidebar-header-expanded\]\s*\{\s*justify-content:\s*center;\s*\}/,
    )
    expect(CSS).toMatch(
      /html\[data-sidebar-prehydrate-collapsed='true'\]\s+aside\[data-main-sidebar\]\s+\[data-sidebar-rail-trigger\]\s*\{[^}]*justify-content:\s*center;\s*\}/,
    )
    // 预水合折叠规则必须在 @media 之外(桌面宽视口也生效):出现在 @media 块之后、大屏指挥台之前
    const at = CSS.indexOf("html[data-sidebar-prehydrate-collapsed='true']")
    expect(at).toBeGreaterThan(CSS.indexOf('@media (max-width: 1023px)'))
    expect(at).toBeLessThan(CSS.indexOf("html[data-workbench-immersive='true']"))
  })

  it('④ Sidebar 用 SSR 传入的 initialCollapsed 作初值;真实折叠态提交后才撤标记;偏好读写走单一出口', () => {
    expect(SIDEBAR).toContain('initialCollapsed = false')
    expect(SIDEBAR).toContain('React.useState(initialCollapsed)')
    expect(SIDEBAR).toContain("root.hasAttribute('data-sidebar-prehydrate-collapsed')")
    expect(SIDEBAR).toContain("root.removeAttribute('data-sidebar-prehydrate-collapsed')")
    expect(SIDEBAR).toContain('const bootCollapsedRef = React.useRef<boolean | null>(null)')
    expect(SIDEBAR).toContain('bootCollapsedRef.current = saved ?? initialCollapsedRef.current')
    expect(SIDEBAR).toContain('if (bootCollapsedRef.current === null) return')
    expect(SIDEBAR).toMatch(
      /if \(collapsed === bootCollapsedRef\.current \|\| isNarrowViewport\) \{/,
    )
    expect(SIDEBAR).toContain('writeSidebarCollapsed(collapsed)')
    expect(SIDEBAR).not.toMatch(/localStorage\.setItem\('sidebar-collapsed'/)
    expect(SIDEBAR).toMatch(/\}, \[collapsed, isNarrowViewport\]\)/)
  })

  it('⑤ 品牌图标占位唯一真相源:直出真实 logo 不留空槽,AI 面板与模型选择器共用同一份', () => {
    const start = BRAND_DEFERRED.indexOf('function BrandIconDeferred')
    expect(start).toBeGreaterThan(-1)
    expect(BRAND_DEFERRED).toMatch(/src="\/images\/logo-36\.png[^"]*"/)
    expect(BRAND_DEFERRED).not.toContain('bg-muted')
    // 两个消费方都只是 re-export,不许再各写一份占位实现
    expect(HELPERS).toContain("from '@/components/ai/brand-icon-deferred'")
    expect(HELPERS).not.toContain('function BrandIconDeferred')
    expect(MODEL_SELECTOR_PARTS).toContain("from '@/components/ai/brand-icon-deferred'")
    expect(MODEL_SELECTOR_PARTS).not.toContain('function BrandIconDeferred')
    expect(MODEL_SELECTOR_PARTS).not.toMatch(/const\s+BrandIconLazy\s*=\s*dynamic\(/)
    // SSR 与水合首帧都必须直出真实 logo(mounted 门控),不能依赖 next/dynamic(ssr:false) 的 null
    expect(BRAND_DEFERRED).toContain('React.useState(false)')
    expect(BRAND_DEFERRED).toMatch(/if \(!mounted\) \{\s*return <BrandIconPlaceholder/)
  })

  it('⑦ 登录态水合切换触发按钮按状态换 key 重挂载,头像后不得残留未登录按钮的黑底过渡', () => {
    expect(USER_ROW).toContain("key={showAuthed ? 'authed' : 'guest'}")
  })

  it('⑥ 服务端首屏:RootLayout 读折叠 cookie → GlobalShell → Sidebar 初值,SSR 直接输出折叠态;偏好唯一出口双写 localStorage+cookie', () => {
    expect(PREF).toContain("export const SIDEBAR_KEY = 'sidebar-collapsed'")
    expect(PREF).toContain('export const SIDEBAR_COOKIE_MAX_AGE = 31536000')
    expect(PREF).toMatch(
      /export function writeSidebarCollapsed\(value: boolean\): void \{[\s\S]*localStorage\.setItem\(SIDEBAR_KEY, String\(value\)\)[\s\S]*document\.cookie = buildSidebarCookie\(value\)/,
    )
    expect(LAYOUT).toContain('parseSidebarCollapsed(cookieStore?.get(SIDEBAR_KEY)?.value) ?? false')
    expect(LAYOUT).toContain('<GlobalShell initialSidebarCollapsed={initialSidebarCollapsed}>')
    expect(GLOBAL_SHELL).toContain('initialSidebarCollapsed = false')
    expect(GLOBAL_SHELL).toContain('initialCollapsed={initialSidebarCollapsed}')
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
