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
const TOPBAR = readFileSync(join(HERE, '..', '..', 'layout', 'GlobalTopBar.tsx'), 'utf8')
const QUICK_ACTIONS = readFileSync(join(HERE, '..', 'SidebarQuickActions.tsx'), 'utf8')
const NAV_GROUP = readFileSync(join(HERE, '..', 'NavGroupSection.tsx'), 'utf8')
const CUSTOM_NAV = readFileSync(join(HERE, '..', 'CustomNavSection.tsx'), 'utf8')
const HEADER = readFileSync(join(HERE, '..', 'SidebarHeader.tsx'), 'utf8')
const NAV_STYLES = readFileSync(join(WEB_ROOT, 'src', 'lib', 'nav-styles.ts'), 'utf8')
const OVERLAY_STACK = readFileSync(join(WEB_ROOT, 'src', 'lib', 'overlay-stack.ts'), 'utf8')
const DROPDOWN_MENU = readFileSync(
  join(WEB_ROOT, 'src', 'components', 'ui', 'dropdown-menu.tsx'),
  'utf8',
)
const USER_ROW = readFileSync(join(HERE, '..', 'SidebarUserRow.tsx'), 'utf8')
const CHAT_HISTORY = readFileSync(join(HERE, '..', '..', 'sidebar-chat-history.tsx'), 'utf8')
const SIDEBAR_SOURCES = [
  SIDEBAR,
  QUICK_ACTIONS,
  NAV_GROUP,
  CUSTOM_NAV,
  HEADER,
  USER_ROW,
  CHAT_HISTORY,
]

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

  it('⑤ 收回/打开按钮全断点归位侧栏头部（<640 也在侧栏内），顶栏不再出汉堡', () => {
    // 2026-12-27 李总实报：侧边栏收回/打开按钮不应变到顶栏标签栏显示。
    expect(SIDEBAR).not.toContain("useMediaQuery('(max-width: 639px)')")
    expect(SIDEBAR).toContain(
      'const canToggleCollapsed = !isNarrowViewport || Boolean(onOpenMobile)',
    )
    expect(SIDEBAR).toContain('onToggleCollapse={handleToggleCollapse}')
    expect(SIDEBAR).toContain('canToggle={canToggleCollapsed}')
    expect(SIDEBAR).toContain('onOpenMobile?.()')
    expect(GLOBAL_SHELL).toContain('onOpenMobile={handleOpenMobile}')
    // 顶栏汉堡已移除：只保留侧栏头部这一枚入口，不重复
    expect(GLOBAL_SHELL).not.toContain('mobileMenuNode')
    expect(GLOBAL_SHELL).not.toContain('PanelLeftOpen')
    expect(GLOBAL_SHELL).toContain('<GlobalTopBarMemo />')
    expect(TOPBAR).toContain('export function GlobalTopBar()')
    expect(TOPBAR).not.toContain('mobileMenu')
  })

  it('⑥ 收回态水合前兜底是「默认拒绝」结构契约：nav 交互项除首个 svg 外一律隐藏', () => {
    // 旧写法逐个点名 span / kbd / 角标,新增一种元素就漏一次网(2026-12-19 Ctrl+U 的 kbd 就是这么
    // 把图标挤出居中位的)。现在默认拒绝:除首个直系 svg 图标外的直系子元素全部 display:none。
    expect(CSS).toMatch(
      /aside\[data-viewport-collapsed='true'\] nav a > :not\(svg\),\s*aside\[data-viewport-collapsed='true'\] nav button > :not\(svg\),\s*aside\[data-viewport-collapsed='true'\] nav a > svg:not\(:first-child\),\s*aside\[data-viewport-collapsed='true'\] nav button > svg:not\(:first-child\) \{\s*display:\s*none;\s*\}/,
    )
    // 展开态区域/文字统一走单一标记整块隐藏,不再维护第二套 data-sidebar-collapsed-hide。
    expect(CSS).toMatch(
      /aside\[data-viewport-collapsed='true'\] \[data-sidebar-expanded-only\] \{\s*display:\s*none;\s*\}/,
    )
    expect(CSS).not.toMatch(/aside\[data-viewport-collapsed='true'\] nav a > span/)
    // 桌面 Sidebar 与 Suspense 占位都把 width 放在行内样式上，窄视口强制折叠宽必须带 !important 才压得住；
    // 否则手机/平板水合前仍以 160/180px 展开，右侧工作区被挤压。
    expect(CSS).toMatch(
      /aside\[data-viewport-collapsed='true'\] \{[\s\S]{0,700}?width: var\(--sidebar-collapsed-width\) !important;[\s\S]{0,200}?min-width: var\(--sidebar-collapsed-width\) !important;[\s\S]{0,200}?max-width: var\(--sidebar-collapsed-width\) !important;/,
    )
    for (const src of SIDEBAR_SOURCES) {
      expect(src).not.toContain('data-sidebar-collapsed-hide')
    }
  })

  it('⑦ 所有展开态专属区域/文字/角标都挂 data-sidebar-expanded-only', () => {
    // 2026-12-31 李总定规:去掉 AI总管 Ctrl+U 常驻角标,改为左侧按钮 hover 提示窗(展开/折叠都挂 Tooltip)。
    expect(QUICK_ACTIONS).not.toContain('<kbd')
    expect(QUICK_ACTIONS.match(/data-sidebar-expanded-only/g)?.length ?? 0).toBeGreaterThanOrEqual(
      1,
    )
    expect(
      QUICK_ACTIONS.match(/<Tooltip content=\{tchat\('masterTitle'\)\} side="right">/g)?.length ??
        0,
    ).toBe(2)
    expect(
      CHAT_HISTORY.match(/role="region"[\s\S]{0,120}?data-sidebar-expanded-only/g),
    ).toHaveLength(3)
    expect(NAV_GROUP).toMatch(
      /data-testid=\{`nav-group-\$\{group\.label\}-toggle`\}[\s\S]{0,80}?data-sidebar-expanded-only/,
    )
    expect(SIDEBAR).toMatch(
      /data-testid="sidebar-more-toggle"[\s\S]{0,80}?data-sidebar-expanded-only/,
    )
    expect(CUSTOM_NAV.match(/data-sidebar-expanded-only/g)?.length ?? 0).toBeGreaterThanOrEqual(2)
    expect(HEADER).toMatch(/data-sidebar-logo[\s\S]{0,60}?data-sidebar-expanded-only/)
    expect(HEADER).toContain('<span data-sidebar-expanded-only className="contents">')
    expect(USER_ROW.match(/data-sidebar-rail-trigger/g)?.length ?? 0).toBeGreaterThanOrEqual(2)
    expect(USER_ROW.match(/data-sidebar-expanded-only/g)?.length ?? 0).toBeGreaterThanOrEqual(3)
  })

  it('⑧ nav 之外的底部登录/用户行触发器在水合前也按 36×36 居中', () => {
    expect(CSS).toMatch(
      /aside\[data-viewport-collapsed='true'\] \[data-sidebar-rail-trigger\] \{\s*width:\s*2\.25rem;[\s\S]{0,240}?justify-content:\s*center;\s*\}/,
    )
  })

  it('⑨ 抽屉打开后抑制侧栏头部「展开」提示气泡，禁止气泡浮在抽屉内容上错位', () => {
    // 2026-12-27 李总实报：窄视口点开抽屉后，白色「展开」气泡悬在抽屉「AI总管」行上方。
    // 触发按钮被抽屉盖住后 Tooltip 必须关闭：Sidebar 传 mobileOpen，Header 空内容走单源 Tooltip 不挂载分支。
    expect(SIDEBAR).toContain('suppressToggleTooltip={mobileOpen}')
    expect(HEADER).toContain('suppressToggleTooltip?: boolean')
    expect(HEADER).toContain("content={suppressToggleTooltip ? '' : t('expand')}")
  })

  it('⑩ 移动抽屉头部不再残留避让旧悬浮按钮的 48px 左缩进，logo 与桌面展开态同起点', () => {
    // 2026-12-27 实测线上 160px 抽屉：旧 pl-12 把 logo 推到 x=48 且挤窄到 64px，左侧一大块空白。
    // 悬浮按钮早已归位侧栏头部，抽屉头部应与桌面展开态共用 px-2（logo 回到 x=8、80px 原宽）。
    expect(HEADER).not.toContain('pl-12')
    expect(HEADER).toContain(
      "'flex h-[44px] shrink-0 items-center justify-between gap-1 px-2 pt-2 pb-0 mx-0'",
    )
  })

  it('⑪ 抽屉关闭态不得继续暴露为可聚焦模态框；打开态桌面侧栏让出焦点；宽视口自动收起', () => {
    // 抽屉懒挂载后关闭仍留在 DOM 中（-translate-x-full），必须 inert + aria-hidden 且摘掉 dialog 语义。
    expect(SIDEBAR).toContain('inert={!mobileOpen}')
    expect(SIDEBAR).toContain('aria-hidden={!mobileOpen || undefined}')
    expect(SIDEBAR).toContain('aria-modal={mobileOpen ? true : undefined}')
    expect(SIDEBAR).toContain("role={mobileOpen ? 'dialog' : undefined}")
    // 抽屉打开时遮罩背后的桌面侧栏不可再被 Tab/读屏进入。
    expect(SIDEBAR).toContain('inert={mobileOpen}')
    expect(SIDEBAR).toContain('aria-hidden={mobileOpen || undefined}')
    // 窄视口开抽屉后拉宽窗口：状态要归零，不能留下被抑制的提示与占用的 Esc 层。
    expect(SIDEBAR).toContain('if (mobileOpen && !isNarrowViewport) onCloseMobile?.()')
  })

  it('⑫ 移动抽屉 logo 必须 eager 加载，不能因先从屏幕外懒挂载而一直空白', () => {
    // 2026-12-27 线上实测：抽屉首次打开后 logo 的 img.complete=false、naturalWidth=0；
    // 手动改 eager 后立即解码为 240×77。抽屉只在首次打开才挂载，eager 不增加首屏成本。
    expect(HEADER).toMatch(/<ThemeLogo[\s\S]{0,260}?loading="eager"/)
  })

  it('⑬ 移动抽屉打开必须圈闭焦点、关闭还原到侧栏展开按钮，并与 Esc 层栈共用层 id', () => {
    // 2026-12-27 线上实测：打开后 activeElement=BODY，Tab 第 46 次逃到顶栏搜索按钮，关闭不还原。
    // 接线锁：Sidebar 用 useFocusTrap 接管抽屉；展开按钮带 data-sidebar-toggle 作为关闭恢复目标；
    // 关闭按钮带 data-autofocus 作为打开首焦点；层 id 单一来源在 overlay-stack.ts，GlobalShell 不得再自建。
    expect(SIDEBAR).toContain('useFocusTrap(mobileDrawerRef, mobileOpen && mobileMounted')
    expect(SIDEBAR).toContain('overlayId: MOBILE_MENU_OVERLAY_ID')
    expect(SIDEBAR).toContain('restoreFocus: restoreDrawerFocus')
    expect(SIDEBAR).toContain("querySelector<HTMLElement>('[data-sidebar-toggle]')")
    expect(SIDEBAR).toContain('ref={desktopSidebarRef}')
    expect(SIDEBAR).toContain('ref={mobileDrawerRef}')
    expect(SIDEBAR).toContain('tabIndex={-1}')
    expect(HEADER).toContain('data-autofocus=""')
    expect(HEADER.match(/data-sidebar-toggle=""/g)?.length ?? 0).toBe(2)
    expect(OVERLAY_STACK).toContain(
      "export const MOBILE_MENU_OVERLAY_ID = 'global-shell-mobile-menu'",
    )
    expect(GLOBAL_SHELL).not.toContain('const MOBILE_MENU_OVERLAY_ID')
    expect(GLOBAL_SHELL).toContain('MOBILE_MENU_OVERLAY_ID')
    // 抽屉内的用户菜单是 Radix Dropdown：必须接同一层栈，否则打开菜单时圈闭会把焦点抢回抽屉。
    expect(DROPDOWN_MENU).toContain('mergeEscStackRef')
    expect(DROPDOWN_MENU).toContain('guardEscKeyDown')
  })

  it('⑭ 窄视口拖拽/按键不得翻桌面折叠偏好；手柄触屏可拖；跨设备布局同步接线在位', () => {
    // 2026-12-30 修复：旧实现在窄视口（桌面 60px 折叠条 / 手机抽屉）对 effectiveCollapsed 调
    // onToggleCollapse，一拖（甚至轻点）就把桌面端折叠偏好静默翻转并写进 localStorage/cookie。
    expect(SIDEBAR).toContain("if (surface === 'desktop' && isNarrowViewport) return")
    expect(SIDEBAR).toContain("if (surface === 'desktop' && collapsed) {")
    expect(SIDEBAR).toContain("onPointerDown={(e) => handleResizeStart(e, 'desktop')}")
    expect(SIDEBAR).toContain("onPointerDown={(e) => handleResizeStart(e, 'mobile')}")
    expect(SIDEBAR).toContain('handleSeparatorKeyDown(e, effectiveCollapsed, !isNarrowViewport)')
    // 触屏拖拽：手柄必须 touch-none，否则斜向拖动会被浏览器判成滚动并 pointercancel 打断。
    expect(SIDEBAR.match(/touch-none select-none/g)?.length ?? 0).toBeGreaterThanOrEqual(2)
    // 折叠态 ARIA：valuenow=60 时 valuemin 必须同档，否则 valuenow<valuemin 是非法 ARIA。
    expect(SIDEBAR).toContain(
      'aria-valuemin={effectiveCollapsed ? SIDEBAR_COLLAPSED_WIDTH : SIDEBAR_MIN_WIDTH}',
    )
    expect(SIDEBAR).toContain('aria-valuetext=')
    // 跨设备布局同步接线锁：hook 造好了必须真被 Sidebar 调用（2026-12-30 工作区曾被回退丢过一次）。
    expect(SIDEBAR).toContain("import { useSidebarLayoutSync } from './use-sidebar-layout-sync'")
    expect(SIDEBAR).toContain('useSidebarLayoutSync({')
  })

  it('⑮ 手柄微交互：12px 命中区、双击复位、拖动宽度气泡、折叠/展开同一份宽度过渡、CSS 变量用 layout effect 同步', () => {
    // 2026-12-30 第二轮优化：8px 命中区太窄难抓，加宽到 12px（左右各跨 aside 右边缘 6px，内线仍居中贴边）。
    expect(
      SIDEBAR.match(
        /right-\[-6px\] top-0 bottom-0 z-20 w-3 cursor-col-resize touch-none select-none/g,
      )?.length ?? 0,
    ).toBe(2)
    // 双击手柄回到默认宽度并持久化（窄视口桌面折叠条忽略，不写偏好）。
    expect(SIDEBAR).toContain('handleResetWidth')
    expect(SIDEBAR).toContain("handleResetWidth('desktop')")
    expect(SIDEBAR).toContain("handleResetWidth('mobile')")
    expect(SIDEBAR).toContain("if (surface === 'desktop' && isNarrowViewport) return")
    // 已是默认宽度时双击复位只闪读数，不声明本地编辑也不重复写偏好（避免丢弃在途远端布局）。
    expect(SIDEBAR).toContain('if (sidebarWidth !== SIDEBAR_WIDTH) {')
    // 拖动中读数气泡：桌面与移动各一份，且不拦截指针事件。
    expect(SIDEBAR.match(/data-sidebar-width-readout=""/g)?.length ?? 0).toBe(2)
    expect(SIDEBAR).toContain('pointer-events-none absolute left-full')
    // 移动抽屉 overflow-hidden：气泡必须朝抽屉内侧（right-full + mr-2），否则会被裁掉看不见。
    expect(SIDEBAR.match(/pointer-events-none absolute right-full/g)?.length ?? 0).toBe(1)
    // 窄视口桌面折叠条拖拽/按键都已禁用：手柄整体不挂载，避免留下可聚焦空控件与挡住右缘的透明命中区。
    expect(SIDEBAR).toContain('{!isNarrowViewport && (')
    // 折叠/展开宽度过渡收口到同一份内联 transition，className 不再留第二套缓动。
    expect(SIDEBAR).not.toContain('transition-[width]')
    expect(SIDEBAR.split("'width 0.2s cubic-bezier(0.4,0,0.2,1)'").length - 1).toBe(1)
    // --sidebar-width 是几何变量，必须 paint 前同步（单一真相源 hooks/use-iso-layout-effect）。
    expect(SIDEBAR).toContain("import { useIsoLayoutEffect } from '@/hooks/use-iso-layout-effect'")
    expect(SIDEBAR).toContain('useIsoLayoutEffect(() => {')
  })

  it('⑯ 拖拽清理不碰卸载组件状态；跨断点取消拖拽；键盘 Home/End 与调节读数气泡', () => {
    // 卸载/跨断点清理只摘监听 + 落盘，不再把 finish（内含 setState）直接当清理函数。
    expect(SIDEBAR).not.toContain('resizeCleanupRef.current = finish')
    expect(SIDEBAR).toContain('const removeListeners = () => {')
    // 卸载保留已拖宽度、跨断点打断不写偏好：清理函数带 persist 参数区分两种调用。
    expect(SIDEBAR).toContain('resizeCleanupRef.current?.(true)')
    expect(SIDEBAR).toContain(
      'React.useEffect(() => {\n    resizeCleanupRef.current?.(false)\n  }, [isNarrowViewport])',
    )
    // 跨断点打断时组件仍在，只摘监听不够：还必须还原起拖宽度、退出拖拽态并清读数气泡，否则过渡时长/气泡永久卡在拖拽态。
    expect(SIDEBAR).not.toContain(
      'if (widthToPersist !== startWidth) persistSidebarWidth(widthToPersist)',
    )
    expect(SIDEBAR).toContain(
      'if (widthToPersist !== startWidth) {\n            persistSidebarWidth(widthToPersist)',
    )
    // 拖拽中卸载不能只落盘 localStorage：最后一帧必须交给云端同步层补发，否则下次挂载被旧远端值覆盖。
    expect(SIDEBAR).toContain('flushLocalLayoutRef.current?.({')
    expect(SIDEBAR).toContain('width: widthToPersist,')
    expect(SIDEBAR).toContain('collapsed: collapsedStateRef.current,')
    expect(SIDEBAR).toContain(
      '// 取消拖拽要真的还原：否则虽未写 localStorage，内存态仍会留在拖后宽度并在宽视口显形/被云同步上行。\n          setSidebarWidth(startWidth)\n          setIsResizing(false)\n          clearWidthReadoutFlash()',
    )
    // 多指触摸：另一根手指的移动/抬起不得篡改或提前结束主手指的拖拽。
    expect(SIDEBAR).toContain('if (ev.pointerId !== activePointerId) return')
    expect(SIDEBAR).toContain("window.addEventListener('pointerup', finishPointer)")
    expect(SIDEBAR).toContain("window.addEventListener('pointercancel', finishPointer)")
    // 只有宽度真的变化才声明本地编辑优先，单击拿焦点/拖到下限外不能丢弃在途远端布局。
    expect(SIDEBAR).toContain('if (next !== startWidth) markEditedOnce()')
    expect(SIDEBAR).toContain('if (latest !== startWidth) {\n          markEditedOnce()')
    // 卸载时若还有一帧没合入，落盘值也要带上最后一段位移。
    expect(SIDEBAR).toContain(
      'widthToPersist = clampSidebarWidth(startWidth + (latestClientX - startX))',
    )
    // 拖拽中卸载要还原全局过渡时长，不能让 --sidebar-transition-duration 永久停在 0s。
    expect(SIDEBAR).toContain(
      "root.style.setProperty('--sidebar-transition-duration', prefersReduced ? '0s' : '0.2s')",
    )
    // 键盘支持 Home / End 并短暂显示读数气泡（指针、键盘、双击复位共用 showWidthReadout）。
    expect(SIDEBAR).toContain("e.key === 'Home'")
    expect(SIDEBAR).toContain("e.key === 'End'")
    expect(SIDEBAR).toContain('flashWidthReadout()')
    expect(SIDEBAR).toContain('[isNarrowViewport, sidebarWidth, flashWidthReadout]')
    // 程序化自动折叠：窄视口已强制折叠不再改桌面偏好；重复请求同态不声明本地编辑。
    expect(SIDEBAR).toContain('if (isNarrowViewportRef.current && want) return')
    expect(SIDEBAR).toContain('if (want === collapsedStateRef.current) return')
    expect(SIDEBAR.match(/\{showWidthReadout && \(/g)?.length ?? 0).toBe(2)
    // 键盘/双击复位的闪现气泡在开始拖拽时先清计时；窗口失焦按当前宽度收尾，避免拖拽态卡死。
    expect(SIDEBAR).toContain('clearWidthReadoutFlash()')
    expect(SIDEBAR).toContain("window.addEventListener('blur', finish)")
    expect(SIDEBAR).toContain("window.removeEventListener('blur', finish)")
  })

  it('⑰ 跨标签 storage 同步不重复上云；浮层 left 与侧栏过渡同源', () => {
    // 跨标签 storage 事件应用另一标签已落盘的布局时，要告知同步 hook 已同步，避免再 PUT 一次云端。
    expect(SIDEBAR).toContain(
      'const { adoptExternalLayout, markLocalEdited, flushLocalLayout } = useSidebarLayoutSync({',
    )
    expect(SIDEBAR).toContain('markLocalEditedRef.current = markLocalEdited')
    expect(SIDEBAR).toContain('flushLocalLayoutRef.current = flushLocalLayout')
    expect(SIDEBAR).toContain('markLocalEditedRef.current()')
    expect(SIDEBAR).toContain('adoptExternalLayout({ width: parsed })')
    expect(SIDEBAR).toContain('adoptExternalLayout({ collapsed: parsed })')
    expect(SIDEBAR).toContain("'--sidebar-transition-duration'")
    expect(SIDEBAR).toContain("sidebarMotionDisabled ? '0s' : '0.2s'")
    expect(SIDEBAR).toContain("window.matchMedia('(prefers-reduced-motion: reduce)')")
    expect(SIDEBAR).toContain("mq.addEventListener?.('change', sync)")
    expect(SIDEBAR).toContain("mq.removeEventListener?.('change', sync)")
    // 首次远端布局落地禁过渡：新设备恢复云端宽度不播放 160→云端 展开动画。
    expect(SIDEBAR).toContain('setSuppressWidthTransition(true)')
    expect(SIDEBAR).toContain('requestAnimationFrame(() => setSuppressWidthTransition(false))')
    // 减少动效时移动抽屉也不得保留 transform 0.2s 滑动（旧实现只去掉了 width，抽屉照滑）。
    expect(SIDEBAR).toContain(
      "transition: sidebarMotionDisabled\n              ? 'none'\n              : 'width 0.2s cubic-bezier(0.4,0,0.2,1), transform 0.2s ease-out',",
    )
    // file-viewer 等 fixed 浮层的 left 过渡读取同一时长变量：折叠/展开同步、拖拽时 0s 跟手。
    const FILE_VIEWER = readFileSync(
      join(WEB_ROOT, 'src', 'components', 'media', 'file-viewer-dialog.tsx'),
      'utf8',
    )
    expect(FILE_VIEWER).toContain(
      "'left var(--sidebar-transition-duration, 0s) cubic-bezier(0.4,0,0.2,1)'",
    )
  })

  it('⑱ 折叠态导航列与头/底同用对称水平内边距（48px 下三处中心同轴），杜绝半像素偏左', () => {
    // 2026-12-30 生产实测:折叠态 nav 曾用非对称 pl-[calc(var(--spacing-sm)_+_1px)] pr-2(左 9 / 右 8px),
    // 注释说是在补偿 aside 的 1px 右边框——但 aside 早已没有右边框(实测 computed border-right-width=0px),
    // 那 1px 成了纯偏移:中段 19 枚按钮中心偏右,头/尾居中,150% 缩放下墨迹中心差≈1px =「有的居中有的偏左」。
    // 2026-12-31 折叠条收窄到 48px:36px 按钮需左右各 6px 呼吸位,折叠态统一 px-1(4px+居中 2px),
    // 展开态保留 px-2(8px),头/中/尾三处对称且共享同一中轴线。
    expect(SIDEBAR).not.toContain('pl-[calc(var(--spacing-sm)_+_1px)]')
    expect(SIDEBAR).toMatch(
      /'hover-scroll min-h-0 flex-1 overflow-x-hidden overflow-y-auto pt-1 pb-0',[\s\S]{0,700}?collapsedState \? 'px-1' : 'px-2',/,
    )
    expect(HEADER).toContain("'flex shrink-0 flex-col items-center gap-1 px-1 pt-2 pb-0 mx-0'")
    expect(USER_ROW).toMatch(
      /SIDEBAR_MENU_LIST_CLASS,\s*collapsed \? 'px-1' : 'px-2',\s*'pt-1 pb-2 bg-background',/,
    )
  })

  it('⑲ 展开态菜单标签统一 truncate：长文案出省略号，不再溢出压到箭头/按钮外', () => {
    // 2026-12-30 生产实测(160px 默认宽):
    // - 英文 AI Steward 等长文案放不下会溢出到按钮外;统一 truncate 后出省略号,绝不覆盖兄弟元素。
    // 2026-12-31 起默认宽再收窄到 140,并去掉 Ctrl+U 常驻角标(改 hover Tooltip),截断规则保持不变。
    const NAVLINK = readFileSync(join(HERE, '..', 'NavLink.tsx'), 'utf8')
    const EXPANDABLE = readFileSync(join(HERE, '..', 'ExpandableNavItem.tsx'), 'utf8')
    expect(QUICK_ACTIONS).not.toContain('min-w-0 whitespace-nowrap text-left')
    expect(QUICK_ACTIONS.match(/min-w-0 truncate text-left/g)?.length ?? 0).toBeGreaterThanOrEqual(
      5,
    )
    expect(NAVLINK).toContain('<span className="min-w-0 truncate text-left">{label}</span>')
    expect(NAV_GROUP).not.toContain('min-w-0 whitespace-nowrap text-left')
    expect(NAV_GROUP).toContain("'min-w-0 truncate text-left'")
    expect(CUSTOM_NAV).not.toContain('min-w-0 whitespace-nowrap text-left')
    // ExpandableNavItem:外层还有 absolute 底部指示符(-bottom-1),overflow:hidden 只能放内层,否则裁掉指示符
    expect(EXPANDABLE).toContain('<span className="min-w-0 truncate">{label}</span>')
    expect(EXPANDABLE).not.toContain('self-stretch whitespace-nowrap')
    // Ctrl+U 常驻提示不再显示,只在悬停左侧 AI总管 按钮时由 Tooltip 弹出名称提示。
    expect(QUICK_ACTIONS).not.toContain('Ctrl+U')
    expect(QUICK_ACTIONS).not.toContain('<kbd')
  })

  it('⑳ 英文侧栏任务卡标题补空格(HistoryChat → Chat History)', () => {
    // 2026-12-30 生产实测:en aiChat.history 拼成 "HistoryChat",配合 uppercase 显示成 HISTORYCHAT;
    // 与 zh 任务列表 / en chatHistory.title「Chat History」对齐。
    const EN = JSON.parse(
      readFileSync(
        join(WEB_ROOT, '..', '..', 'packages', 'i18n', 'messages', 'web', 'en.json'),
        'utf8',
      ),
    ) as { aiChat: { history: string } }
    expect(EN.aiChat.history).toBe('Chat History')
  })
  it('㉑ 触屏/窄屏手柄与被裁问题：抽屉裁剪下放内层、手柄常显、SSR 水合前桌面手柄由 CSS 隐藏', () => {
    // 移动抽屉 aside 自身不再 overflow-hidden（否则右侧越出 6px 的命中区被裁掉一半），
    // 裁剪交给内层内容容器，手柄作为 aside 兄弟节点可完整命中。
    expect(SIDEBAR).not.toContain(
      "'fixed inset-y-0 left-0 z-modal flex flex-col overflow-hidden bg-background shadow-elevation-xl transition-transform duration-200 ease-out outline-none min-[1024px]:hidden'",
    )
    expect(SIDEBAR).toContain(
      "'fixed inset-y-0 left-0 z-modal flex flex-col bg-background shadow-elevation-xl transition-transform duration-200 ease-out outline-none min-[1024px]:hidden'",
    )
    expect(SIDEBAR).toContain('data-sidebar-mobile-drawer-content=""')
    expect(SIDEBAR).toContain('flex min-h-0 flex-1 flex-col overflow-hidden')
    expect(SIDEBAR.match(/data-sidebar-resize-handle=""/g)).toHaveLength(2)
    expect(SIDEBAR).toContain('data-sidebar-desktop-handle=""')
    expect(CSS).toContain('aside[data-main-sidebar] [data-sidebar-desktop-handle]')
    expect(CSS).toMatch(
      /@media \(hover: none\), \(pointer: coarse\) \{[\s\S]{0,220}?\[data-sidebar-resize-handle\] \.resize-handle-line/,
    )
    // 触屏命中区：透明伪元素把 12px 命中区扩到 32px（左右各 16px），细线/桌面命中区不变。
    expect(CSS).toMatch(
      /@media \(hover: none\), \(pointer: coarse\) \{[\s\S]{0,600}?\[data-sidebar-resize-handle\]::before \{[\s\S]{0,180}?width: 2rem;[\s\S]{0,80}?transform: translateX\(-50%\);[\s\S]{0,40}?\}/,
    )
  })

  it('㉒ 同步边界：无位移拖拽不写偏好、本机脏宽度自愈、storage.clear 回默认、窄屏水合前手柄不占焦点', () => {
    expect(SIDEBAR).toContain(
      'if (latest !== startWidth) {\n          markEditedOnce()\n          persistSidebarWidth(latest)\n        }',
    )
    expect(SIDEBAR).toContain(
      'if (widthToPersist !== startWidth) {\n            persistSidebarWidth(widthToPersist)',
    )
    // 首帧读到的越界/小数/空串宽度要规范化写回 localStorage，不留下每次启动重算的脏值。
    expect(SIDEBAR).toContain('if (saved !== null && saved !== String(normalized)) {')
    expect(SIDEBAR).toContain('persistSidebarWidth(normalized)')
    expect(SIDEBAR).toContain('const cleared = e.key === null || e.newValue === null')
  })

  it('㉓ 展开态头部在 120px 最小宽下不缩 logo：120–135px 改用 24px 收回按钮窄槽，logo 恒 80px 原位', () => {
    // 2026-12-31 李总两轮实测:① 旧 80+4+36 超过 104px 内容宽，按钮右缘溢出 8px 贴边;
    // ② 上一版把 logo 缩到 64px 换按钮内收，被李总否决「把我的 logo 顶左边去了，这样不行」。
    // 最终方案:logo 固定 80px 不缩不左移(与 140px 时逐像素同位);侧栏 <136px 时头部 gap-0、
    // 收回按钮收成 24px 宽窄槽，120px 下 8+80+0+24+8=120，按钮右缘 112px、右侧 8px 内边距。
    expect(HEADER).toContain(
      "'flex h-[44px] shrink-0 items-center justify-between gap-1 px-2 pt-2 pb-0 mx-0 transition-[padding] duration-200'",
    )
    expect(HEADER).toContain("narrow && 'gap-0'")
    expect(HEADER).toContain(
      'className="flex w-[80px] shrink-0 cursor-pointer [&_img]:pointer-events-none"',
    )
    expect(HEADER).toContain(
      'className="h-[26px] w-auto max-w-[80px] flex-shrink-0 transition-opacity hover:opacity-80"',
    )
    expect(HEADER).not.toContain('max-w-full min-w-0')
    expect(HEADER).toContain("narrow && 'w-6'")
    expect(SIDEBAR).toContain(
      'narrow={!effectiveCollapsed && sidebarWidth < SIDEBAR_MAX_WIDTH - 4}',
    )
  })

  it('㉔ 侧栏菜单基础类禁止 leading-none：truncate 的 overflow:hidden 会把中文文字顶部真实裁掉 1px', () => {
    // 2026-12-31 李总实报「全部功能 / 我的公司 / AI应用 / 社区 等所有菜单文字顶部被裁」:
    // 菜单文字 span 统一 truncate(overflow:hidden),基础类若带 leading-none(11.9px),
    // 行盒比中文自然行盒小,字形上沿被 span 裁平;保留 text-sm 自带 1.4286 行高才完整。
    const base = NAV_STYLES.match(
      /export const SIDEBAR_MENU_ITEM_BASE_CLASS =\s*\n\s*'([^']+)'/,
    )?.[1]
    expect(base, '未解析到 SIDEBAR_MENU_ITEM_BASE_CLASS').toBeTruthy()
    expect(base).toContain('text-sm')
    expect(base).not.toContain('leading-none')
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
