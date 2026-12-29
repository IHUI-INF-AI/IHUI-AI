// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 桌面壁纸模式壳层布局契约锁（2026-12-29 立）：
// 壁纸模式下隐藏顶栏/监控版块导航等壳层元素的样式统一住在 web 端 globals.css（单一真相源），
// 宿主只写 html[data-wallpaper='1'] 标记、不再注入布局 CSS。
// 2026-12-29 结构根治「窄边被顶没」：顶部 8px(窄屏 4px)缓冲从 GlobalTopBar 内部 padding 迁到
// 不会消失的右侧工作区列容器 #work-area-portal-root 统一承担——顶栏隐藏/占位/替换时工作区
// 顶部小窄边始终保留，不再靠壁纸模式 CSS 补 padding 打补丁。
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

import { describe, expect, it } from 'vitest'

const here = dirname(fileURLToPath(import.meta.url))
const webRoot = join(here, '../..')
const repoRoot = join(webRoot, '../..')

function readWeb(rel: string): string {
  return readFileSync(join(webRoot, rel), 'utf8')
}

describe('桌面壁纸模式壳层布局契约', () => {
  const css = readWeb('app/globals.css')

  it('globals.css 承载壁纸壳层适配（隐藏顶栏/导航/滚动条，且只在真正大屏渲染时生效）', () => {
    expect(css).toContain(
      "html[data-wallpaper='1']:has(.wb-root, .quant-live-header-aura) [data-global-topbar]",
    )
    expect(css).toContain(
      "html[data-wallpaper='1']:has(.wb-root, .quant-live-header-aura) [data-global-topbar-fallback]",
    )
    expect(css).toContain(
      "html[data-wallpaper='1']:has(.wb-root, .quant-live-header-aura) nav.admin-workspace-nav",
    )
    expect(css).toContain(
      "html[data-wallpaper='1']:has(.wb-root, .quant-live-header-aura) .wb-scroll-host",
    )
    expect(css).toContain("html.ihui-wallpaper-boot[data-wallpaper='1']")
    // 加载期防闪不能依赖 :has 等大屏根节点先渲染，否则 chunk 到位前会闪一帧顶栏/AI 面板
    expect(css).toContain("html.ihui-wallpaper-boot[data-wallpaper='1'] [data-global-topbar]")
    expect(css).toContain(
      "html.ihui-wallpaper-boot[data-wallpaper='1'] [data-global-topbar-fallback]",
    )
    expect(css).toContain("html.ihui-wallpaper-boot[data-wallpaper='1'] [data-testid='ai-panel-root']")
  })

  it('顶部缓冲归右侧工作区列容器所有，不随顶栏隐藏丢失（结构根治，无壁纸专用 padding 补丁）', () => {
    const shell = readWeb('src/components/layout/GlobalShell.tsx')
    expect(shell).toContain('pt-1 min-[1024px]:pt-2')
    const topbar = readWeb('src/components/layout/GlobalTopBar.tsx')
    expect(topbar).toMatch(/className="pb-1 pr-2 min-\[1024px\]:pb-1\.5 shrink-0 select-none cursor-move"/)
    expect(topbar).not.toMatch(/className="[^"]*min-\[1024px\]:pt-2/)
    expect(css).not.toContain('padding-top: 0.5rem !important')
  })

  it('壁纸大屏隐藏更新/安装等全局提示浮层（按容器锚点整体隐藏）', () => {
    expect(readWeb('src/components/layout/GlobalShell.tsx')).toContain('data-global-overlay="update-banners"')
    expect(readWeb('src/components/layout/GlobalShell.tsx')).toContain('data-global-overlay="pwa-install"')
    expect(css).toContain("[data-global-overlay='update-banners']")
    expect(css).toContain("[data-global-overlay='pwa-install']")
  })

  it('视图切换器隐藏「监控面板」走显式语义标记，不依赖按钮顺序', () => {
    expect(css).toContain("[role='tablist']")
    expect(css).toContain("button[data-monitor-tab='panels']")
    expect(css).not.toContain('button:first-child')
  })

  it('MainShell 工作区外层挂稳定锚点 data-workspace-frame', () => {
    expect(readWeb('src/components/layout/MainShell.tsx')).toContain('data-workspace-frame')
  })

  it('壁纸交互与视图记忆由页面原生代码承载（侧栏/AI面板/视图切换/记忆）', () => {
    const lib = readWeb('src/lib/wallpaper-mode.ts')
    expect(lib).toContain("'ihui-wallpaper-view'")
    expect(lib).toContain('ihui_wallpaper_view')
    expect(lib).toContain("'ihui:wallpaper-switch-view'")
    const page = readWeb('app/(main)/admin/monitor/panels/page.tsx')
    expect(page).toContain('WallpaperModeBridge')
    expect(page).toContain('WALLPAPER_SWITCH_VIEW_EVENT')
    expect(page).toContain('writeSavedWallpaperView')
    expect(page).toContain('useAiPanelStore')
    expect(page).toContain('hidePanels')
    expect(page).toContain('requestSidebarCollapsed')
    // 普通浏览器预览离开时清理标记，避免 data-wallpaper/boot class 污染后续路由
    expect(page).toContain("removeAttribute('data-wallpaper')")
    expect(page).toContain('hadWallpaperAttr')
  })

  it('壁纸宿主不再注入布局 CSS / 交互脚本，只写 data-wallpaper 标记并携带 wallpaper=1', () => {
    const host = readFileSync(
      join(repoRoot, 'scripts/desktop/wallboard-wallpaper/WallWebViewer.cs'),
      'utf8',
    )
    expect(host).toContain('view=wallboard&wallpaper=1')
    expect(host).toContain("setAttribute('data-wallpaper','1')")
    expect(host).not.toContain('private const string WallpaperCss')
    expect(host).not.toContain('private const string WallpaperCollapseScript')
    expect(host).not.toContain('private const string WallpaperViewMemoryScript')
    expect(host).not.toContain("createElement('style')")
    expect(host).not.toContain('ai-panel-close-button')
    expect(host).not.toContain('sidebar-collapse-request')
    expect(host).not.toContain('ihui_wallpaper_view')
  })

  it('壁纸大屏切换器带「桌面」按钮，点击通知宿主切到带快捷方式图标的正常桌面', () => {
    const lib = readWeb('src/lib/wallpaper-mode.ts')
    expect(lib).toContain("'ihui:wallpaper-show-desktop'")
    expect(lib).toContain('requestShowNormalDesktop')
    const page = readWeb('app/(main)/admin/monitor/panels/page.tsx')
    expect(page).toContain('requestShowNormalDesktop')
    expect(page).toContain('value="desktop"')
    expect(page).toContain('data-monitor-tab="desktop"')
    expect(page).toContain('viewDesktop')
    // 正常桌面模式下用项目原生 Button 渲染「返回监控大屏」胶囊，而不是宿主自绘控件
    expect(lib).toContain("'ihui:wallpaper-return-wallboard'")
    expect(lib).toContain("'ihui:wallpaper-desktop-bar'")
    expect(lib).toContain("'ihui:wallpaper-wallboard-mode'")
    expect(lib).toContain('requestReturnToWallboard')
    expect(page).toContain('requestReturnToWallboard')
    expect(page).toContain('desktopBar')
    expect(page).toContain('returnWallboard')
    expect(page).toContain('ArrowLeft')
    const host = readFileSync(
      join(repoRoot, 'scripts/desktop/wallboard-wallpaper/WallWebViewer.cs'),
      'utf8',
    )
    expect(host).toContain('ihui:wallpaper-show-desktop')
    expect(host).toContain('WebMessageReceived')
    expect(host).toContain('ShowDesktop')
    expect(host).toContain('_desktopMode')
    expect(host).toContain('ihui:wallpaper-return-wallboard')
    expect(host).toContain('ihui:wallpaper-desktop-bar')
    expect(host).toContain('ihui:wallpaper-wallboard-mode')
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
