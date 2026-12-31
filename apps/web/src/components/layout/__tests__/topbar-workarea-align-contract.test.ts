// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// @vitest-environment node

/**
 * 顶栏首按钮 ↔ 工作区卡片 左对齐 契约锁(2026-12-27 用户实拍根治)
 *
 * 病象:窄视口(<640px)下,顶栏第一个按钮(汉堡菜单)左缘与工作区卡片左缘差 8px(卡片右偏)。
 * 根因是「左侧口径」被写了两份:GlobalTopBar 只量搜索按钮且 <640 恒写 0,MainShell 又在
 * <640 写死 pl-2(8px);两边各改各的 —— 2026-12-03 归零汉堡 margin、2026-12-04 又加 pl-2,
 * 于是同一处对齐问题反复复发。
 *
 * 收敛为单一口径(本锁逐条钉死):
 *  ① 顶栏首个可见首控件带 data-topbar-lead：桌面端为 Xiaofang 启动钮(搜索按钮前面第一个),
 *     浏览器端为搜索按钮(TagsView)；收回/打开按钮已归位侧栏头部,
 *     GlobalShell 不再往顶栏注入汉堡(GlobalTopBar 无 mobileMenu prop);
 *  ② GlobalTopBar.measure 取 [data-topbar-lead] 首个可见项实测 left 写 --topbar-content-left,
 *     不再按视口宽度分支、不再写死搜索按钮单项;
 *  ③ MainShell 外层 wrapper 左侧 padding 只吃 var(--topbar-content-left),任何断点都不得再写 pl-2/pl-*。
 */
import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const HERE = dirname(fileURLToPath(import.meta.url))
const LAYOUT_DIR = join(HERE, '..')
const read = (...p: string[]) => readFileSync(join(LAYOUT_DIR, ...p), 'utf8')

const MAIN_SHELL = read('MainShell.tsx')
const GLOBAL_TOPBAR = read('GlobalTopBar.tsx')
const GLOBAL_SHELL = read('GlobalShell.tsx')
const TAGS_VIEW = read('TagsView.tsx')
const XIAOFANG_LAUNCHER = read('XiaofangLauncher.tsx')

describe('顶栏首按钮 ↔ 工作区卡片 左对齐(单一口径契约锁)', () => {
  it('① 顶栏首控件契约：Xiaofang 启动钮全端显示(浏览器端正常尺寸也显示)且在搜索前带 lead，搜索按钮兜底 lead', () => {
    expect(TAGS_VIEW).toContain('data-topbar-search-btn')
    expect(TAGS_VIEW).toMatch(/data-topbar-search-btn\s+data-topbar-lead/)
    expect(XIAOFANG_LAUNCHER).toContain('data-topbar-lead=""')
    const topbarRow = GLOBAL_TOPBAR.slice(
      GLOBAL_TOPBAR.indexOf('{...WORKSPACE_TAG_BAR_MARKER}'),
    )
    const xiaofangAt = topbarRow.indexOf('<XiaofangLauncher')
    const searchAt = topbarRow.indexOf('<TagsViewSearchButton')
    expect(xiaofangAt).toBeGreaterThan(-1)
    expect(searchAt).toBeGreaterThan(xiaofangAt)
    // 2027-01-01 李总要求:浏览器端正常尺寸也要显示协作条小方 —— 顶栏不再用 isDesktop 门,无条件挂载
    expect(GLOBAL_TOPBAR).toContain('<XiaofangLauncher />')
    expect(GLOBAL_TOPBAR).not.toMatch(/isDesktop\s*&&\s*<XiaofangLauncher/)
    expect(GLOBAL_SHELL).not.toContain('data-topbar-lead')
    expect(GLOBAL_SHELL).not.toContain('mobileMenuNode')
    expect(GLOBAL_TOPBAR).not.toContain('mobileMenu')
    expect(GLOBAL_TOPBAR).toContain('export function GlobalTopBar()')
  })

  it('② GlobalTopBar 量首个可见 [data-topbar-lead] 的 left,不再有 <640 视口分支', () => {
    expect(GLOBAL_TOPBAR).toContain("querySelectorAll<HTMLElement>('[data-topbar-lead]')")
    expect(GLOBAL_TOPBAR).toMatch(/setProperty\(\s*'--topbar-content-left'/)
    expect(GLOBAL_TOPBAR).not.toMatch(/innerWidth\s*<\s*640/)
  })

  it('③ MainShell wrapper 只吃 var(--topbar-content-left),禁止任何按断点的 pl 覆盖', () => {
    expect(MAIN_SHELL).toContain('pl-[var(--topbar-content-left)]')
    expect(MAIN_SHELL).not.toMatch(/pl-2\s+min-\[640px\]:pl-/)
    expect(MAIN_SHELL).not.toMatch(/min-\[640px\]:pl-\[var\(--topbar-content-left\)\]/)
    const wrapperLine =
      MAIN_SHELL.split('\n').find(
        (l) => l.includes('className=') && l.includes('pl-[var(--topbar-content-left)]'),
      ) ?? ''
    expect(wrapperLine).toContain('pr-2')
    expect(wrapperLine).not.toMatch(/\bpl-2\b/)
  })

  it('④ 顶部缓冲归右侧工作区列容器所有，顶栏不拥有顶部 padding(隐藏/替换顶栏不丢顶部窄边)', () => {
    // 2026-12-29 根治「隐藏顶栏连带顶没顶部 8px」：顶部缓冲挂在不随顶栏消失的 #work-area-portal-root 上
    expect(GLOBAL_SHELL).toContain('pt-1 min-[1024px]:pt-2')
    expect(GLOBAL_TOPBAR).not.toMatch(/className="[^"]*min-\[1024px\]:pt-2/)
    expect(GLOBAL_TOPBAR).not.toMatch(/className="[^"]*\bpt-1\b/)
    // Suspense 占位同样只保留自身底边距，顶部间距由外层容器统一提供，避免占位/到场切换高度漂移
    expect(GLOBAL_SHELL).toMatch(
      /shrink-0 pb-1 pr-2 min-\[1024px\]:pb-1\.5[\s\S]{0,80}className="h-9"/,
    )
  })

  it('⑤ 隐藏顶栏时清掉旧测量变量并回落默认 0px；工作区左界变量归稳定列容器维护', () => {
    expect(GLOBAL_TOPBAR).toContain("removeProperty('--topbar-content-left')")
    expect(GLOBAL_TOPBAR).toContain("removeProperty('--topbar-tags-right')")
    expect(GLOBAL_TOPBAR).toMatch(/innerRect\.width\s*<=\s*0/)
    expect(GLOBAL_TOPBAR).not.toContain("setProperty('--work-area-left'")
    // --work-area-left 不再由可隐藏/懒加载的顶栏写入，改由 GlobalShell 在稳定列容器上观察
    expect(GLOBAL_SHELL).toContain("getElementById('work-area-portal-root')")
    expect(GLOBAL_SHELL).toMatch(/setProperty\(\s*'--work-area-left'/)
    expect(GLOBAL_SHELL).toContain('ro.observe(portal)')
    expect(GLOBAL_SHELL).toContain("addEventListener('resize', schedule)")
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
