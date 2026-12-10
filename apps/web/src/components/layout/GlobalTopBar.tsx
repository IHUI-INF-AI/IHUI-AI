// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'
/* eslint-disable jsx-a11y/no-static-element-interactions -- 桌面端窗口控制(拖拽/resize/双击最大化)是鼠标专用交互,不适用于键盘/屏幕阅读器 */

import * as React from 'react'
import { useRouter } from 'next/navigation'
import { useNavigateWithProgress } from '@/stores/navigation'
import Link from 'next/link'
import { useLocale, useTranslations } from 'next-intl'
import {
  ChevronLeft,
  Plus,
  Globe,
  FileText,
  Terminal,
  Code2,
  GitCompare,
  Bot,
  Plug,
  Sparkles,
  Store,
  Library,
  Boxes,
  LayoutGrid,
  Search,
  X,
  Square,
  Minus,
} from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { rnRadius } from '@ihui/design-tokens'
import {
  createWebviewBridgeEvent,
  postWebviewBridgeEvent,
} from '@ihui/shared/constants/webview-bridge'
import { cn } from '@/lib/utils'
import { semanticIconComponent } from '@/lib/generated/semantic-icons'
import { isTopOverlay, popOverlay, pushOverlay } from '@/lib/overlay-stack'

/** 层栈 id(见 @/lib/overlay-stack):Plus 弹窗的 Esc 只在栈顶时被消费 */
const PLUS_POPOVER_OVERLAY_ID = 'global-topbar-plus'
/** 生态市场弹层的层栈 id(与 Plus 同一套 overlay-stack,一次 Esc 只关最上层) */
const ECOSYSTEM_POPOVER_OVERLAY_ID = 'global-topbar-ecosystem'
import { useDesktop } from '@/hooks/use-desktop'
import { useIDEWorkspace } from '@/stores/ide-workspace'
import { useWorkPanelStore } from '@/stores/work-panel'
import { useTopBarBackStore } from '@/stores/topbar-back'
import {
  minimizeWindow,
  toggleMaximizeWindow,
  closeWindow,
  beginWindowResize,
  onMaximizeChange,
  isWindowMaximized,
  onWindowFocusChange,
  isWindowFocused,
  isTauri,
} from '@/lib/tauri-bridge'
import {
  getModalDimState,
  subscribeModalDim,
  type ModalDimState,
} from '@/lib/modal-overlay-watcher'
import { armWindowDragOnFirstMove, isDraggableBlankArea } from '@/lib/window-drag'
import { TOPBAR_BTN_BASE, TOPBAR_BTN_W9 } from '@/lib/nav-styles'
import { TagsView, TagsViewSearchButton, TagsViewChevronButton } from './TagsView'
import { TopBarNotificationBell } from './topbar-notification-bell'
import { TopBarPinButton } from './topbar-pin-button'
import { Tooltip } from '@/components/feedback'
import { SearchInput } from '@ihui/ui-react'
// 2026-09-15 治理:Plus 菜单定位/portal/关闭逻辑统一收敛到 PortalPanel
// (此前打开时快照 plusRect + 手写 fixed 定位,滚动时不跟随;PortalPanel 自带同步)。
import { PortalPanel } from '@/components/feedback/portal-panel'
import { useIsMobile } from '@/hooks/use-media-query'

/**
 * 顶栏双击最小化的排除表：只有"自己握着双击语义"的控件才拦。
 * 与 window-drag.ts 的 INTERACTIVE_SELECTOR 有意不同 —— 拖窗要排除 <a>(标签自带
 * HTML5 draggable 排序)，双击最小化不该排除：标签/logo 双击没有原生动作，
 * 整条顶栏才是用户嘴里的"窗口顶部区域"。
 */
const TOP_BAR_DOUBLE_CLICK_EXCLUDE =
  'button, input, textarea, select, [role="button"], [data-topbar-dblclick-skip]'

type PlusMenuAction = {
  /** 唯一 key,i18n 标签用 `topBar.<key>` 解析 */
  key: 'document' | 'browser' | 'terminal' | 'editor' | 'codeChanges' | 'agent' | 'mcp'
  icon: LucideIcon
  /** 跳转路径(相对路径,会经 next/navigation 解析) */
  href?: string
  /** 切换 IDE 顶 tab(可选,触发 useIDEWorkspace.setActiveTopTab) */
  setIdeTab?:
    | 'editor'
    | 'document'
    | 'terminal'
    | 'browser'
    | 'code-changes'
    | 'figma'
    | 'agent'
    | 'mcp'
    | 'settings'
  /** 触发 WorkPanel 切换(可选,内置浏览器复用) */
  toggleWorkPanel?: boolean
  /** 全局直接快捷键(可选,显示在菜单项右侧)
   * 2026-07-30 用户规则:"可以做快捷键 组合键 你深度思考分析设计去做好"
   * 设计原则(做减法):只为最高频入口(设置)标独立快捷键,其他 7 项通过 Ctrl+Shift+P 命令面板搜索触发
   * 避免快捷键爆炸(用户记不住 + 浏览器冲突);打开设置为 VS Code 标准 Ctrl+Shift+,,
   * 2026-09-22 起让位 IDE 设置视图(原 Ctrl+, 归 use-ide-shortcuts 单主) */
  shortcut?: string
}

const PLUS_MENU_GROUPS: Array<{
  titleKey: 'groupView' | 'groupTools'
  items: PlusMenuAction[]
}> = [
  {
    titleKey: 'groupView',
    items: [
      { key: 'document', icon: FileText, href: '/docs' },
      { key: 'browser', icon: Globe, toggleWorkPanel: true },
    ],
  },
  {
    titleKey: 'groupTools',
    items: [
      // 2026-07-31 修复路由断裂:原 href:'/workspace'(项目列表页,不渲染 IDELayout)
      // → 改为 '/developer/ide'(真正渲染 IDELayout 的路由,app/(main)/developer/ide/page.tsx)
      // 否则 setIdeTab 设置的 store 状态无人消费,5 项点击后只看到项目列表
      { key: 'editor', icon: Code2, href: '/developer/ide', setIdeTab: 'editor' },
      { key: 'terminal', icon: Terminal, href: '/developer/ide', setIdeTab: 'terminal' },
      { key: 'codeChanges', icon: GitCompare, href: '/developer/ide', setIdeTab: 'code-changes' },
      { key: 'agent', icon: Bot, href: '/developer/ide', setIdeTab: 'agent' },
      { key: 'mcp', icon: Plug, href: '/developer/ide', setIdeTab: 'mcp' },
    ],
  },
  // 2026-09-25 D17 生态统一入口:原第三组(groupSettings)并列的 5 个市场入口
  // (/ai-skills /mcp-store /capability-market /skills/market /connectors)
  // 已收敛为顶栏独立的「生态市场」入口(见下方 TopBarEcosystemMenu),不再并列在此。
  // 2026-08-14 用户要求"把设置按钮从功能菜单内拿出来":
  // 设置项已提取到左侧侧边栏底部用户行下拉菜单(2026-09-21 前为独立工具栏 SidebarActions),
  // 不再放在本菜单内。Ctrl+Shift+, 全局快捷键仍由 useGlobalShortcuts + GlobalHooksProvider 跳转 /settings。
]

// ================== 生态市场入口(D17) ==================

/** 聚合页卡片键(`ecosystem.cards.<key>`),与 ecosystem-hub.tsx 的 MarketKey 同一组 */
type EcosystemMarketKey =
  'aiSkills' | 'mcpStore' | 'capabilityMarket' | 'skillsMarket' | 'connectors'

/** 顶栏「生态市场」弹层直达项:href 与聚合页 MARKETS 表逐条同值(该表未导出,词包冻结轮不新增共享模块) */
const ECOSYSTEM_MARKETS: ReadonlyArray<{
  key: EcosystemMarketKey
  href: string
  icon: LucideIcon
}> = [
  { key: 'aiSkills', href: '/ai-skills', icon: Sparkles },
  { key: 'mcpStore', href: '/mcp-store', icon: Store },
  { key: 'capabilityMarket', href: '/capability-market', icon: Boxes },
  { key: 'skillsMarket', href: '/skills/market', icon: semanticIconComponent('skill') },
  { key: 'connectors', href: '/connectors', icon: Library },
]

/** D17 收敛后的唯一目标:生态聚合页(老 URL 仍各自直达,未加跳转表 / 未删路由) */
const ECOSYSTEM_HUB_HREF = '/ecosystem'

/**
 * GlobalTopBar — 全站常驻的顶栏(2026-07-30 立)
 *
 * 设计目标:
 * - 把原先仅在 (main) 路由组 MainShell 内部渲染的标签栏 + 内置浏览器入口 + 窗口控制
 *   提升到 GlobalShell 全局层级,让 marketing / auth / sso / forbidden / login 等所有路由
 *   都能看到常驻顶栏(用户决策:严格全站显示含 marketing/auth)。
 * - 替代原 MainShell 顶栏的 Globe 入口:统一从 Plus 弹窗触发"内置浏览器"(workPanel toggle)。
 * - 桌面端(Tauri)能力:8 方向 resize + 窗口控制按钮 + 拖拽区域 + 双击最小化
 *   全部跟原 MainShell 保持一致,只是位置上移到 GlobalTopBar。
 *
 * 布局:
 *   <div pt-1/pr-2/min-[1024px]:pt-2… shrink-0 select-none cursor-default>   ← 外层透明容器:仅管理垂直间距 + 右侧缓冲
 *     <div flex h-9 items-center gap-1>                                      ← 内层 flex(总高拆解见下方 JSX 注释)
 *       <TagsViewSearchButton 36x36 />                                       ← 搜索
 *       <Plus 36x36 />                                                       ← 添加视图(8 项菜单)
 *       <TagsViewChevronButton 36x36 />                                      ← 关闭其他/全部(tags 为空不渲染)
 *       <TagsView flex-1 />                                                  ← 标签栏(a 标签)
 *       <WindowControls>                                                     ← 仅桌面端:Min/Max/Close
 *     </div>
 *   </div>
 *   桌面端总高 50px = pt-2(8) + h-9(36) + pb-1.5(6);右缘 pr-2 与下方工作展示区卡片右缘对齐(2026-09-02 修,不再用水平 16px)。
 *   注:设置按钮不在顶栏 —— 2026-08-14 用户指定放左侧侧边栏底部,2026-09-21 起收进用户行下拉菜单(原 SidebarActions 已删)。
 *
 * 与 MainShell 的分工:
 * - GlobalTopBar:负责全站顶栏(标签 + Plus 弹窗 + 窗口控制 + 桌面端拖拽/resize)
 * - MainShell:仅保留工作区卡片容器(bg-shell-panel rounded-xl),不再渲染顶栏
 * - (main) 路由组以外:children 直接渲染到 work-area-portal-root,
 *   标签栏仍可见(TagsView 永远走 addTag 派生自 pathname,无论在哪个路由组)
 *
 * 平台独占:仅 web 端(AGENTS.md §9 显式标注)。
 * 其他端(api/ai-service/desktop/extension/mobile-rn/miniapp-taro/cli)无此概念,无须同步。
 */
/**
 * GlobalTopBar — 顶栏 flex 顺序契约(2026-09-08 第十四轮):
 *   0. <MobileMenuSlot>  ← 移动端汉堡菜单按钮(GlobalShell 通过 prop 注入,仅 lg 以下显示)
 *   1. TagsViewSearchButton    ← 搜索按钮(36x36)
 *   1.5 TopBarBackButton       ← 统一返回键 36x36(2026-09-08 立,搜索右侧/加号左侧,
 *                                  由 topbar-back store 驱动显隐,无返回需求时动画收起不占位)
 *   2. <Plus>                  ← 添加视图 36x36(从原第 3 位上移)
 *   2.5 <TopBarEcosystemMenu>  ← 生态市场单入口 36x36(D17:顶栏并列 5 个市场入口收敛为此 1 个,
 *                                  点击展开弹层:首项 = /ecosystem 聚合页,其下保留 5 条直达)
 *   3. TagsViewChevronButton   ← 关闭其他/全部 36x36(tags.length===0 不渲染,从原第 2 位下移)
 *   4. <TagsView>              ← 标签栏(a 标签)flex-1 占满剩余空间
 */
export function GlobalTopBar({ mobileMenu }: { mobileMenu?: React.ReactNode } = {}) {
  const { isDesktop } = useDesktop()
  const isMobile = useIsMobile()
  const t = useTranslations('ide')
  const tNav = useTranslations('nav')
  const navigate = useNavigateWithProgress()
  const setActiveTopTab = useIDEWorkspace((s) => s.setActiveTopTab)
  const toggleWorkPanel = useWorkPanelStore((s) => s.toggle)

  const [plusOpen, setPlusOpen] = React.useState(false)
  const [plusQuery, setPlusQuery] = React.useState('')
  // 2026-09-15 迁移 PortalPanel:原 plusRect 快照 + 手写 fixed 定位已删除,
  // 弹窗位置由 PortalPanel 依据 plusRef 实时计算(滚动/resize 自动跟随)。
  // 2026-07-30 用户规则:"可以做快捷键 组合键 你深度思考分析设计去做好"
  // 键盘导航:↑↓ 切换选中项 / Enter 确认 / Ctrl+Shift+P 全局打开
  const [activeIndex, setActiveIndex] = React.useState(0)
  const plusRef = React.useRef<HTMLDivElement>(null)
  const plusInputRef = React.useRef<HTMLInputElement>(null)
  // 2026-08-01 立:顶栏内层 flex 容器 ref,用于 ResizeObserver 动态测量搜索按钮 left,
  // 设置 --topbar-content-left CSS 变量,根治工作区卡片与搜索按钮对齐问题。
  // 详见下方 useEffect 注释。
  const topbarInnerRef = React.useRef<HTMLDivElement>(null)
  // 顶栏空白区双击判定(见下方 effect):根节点用于圈定"只认顶栏这块区域",
  // 上一次按下用于自行判双击 —— 不依赖浏览器 detail,原生拖拽打断 click 链也不影响。
  const dragRegionRef = React.useRef<HTMLDivElement>(null)
  const lastTopbarPressRef = React.useRef<{ at: number; x: number; y: number } | null>(null)

  // 桌面端:窗口最大化状态(Tauri onResized 事件)
  const [isMaximized, setIsMaximized] = React.useState(false)
  // 桌面端:窗口系统焦点(失焦 → 三按钮非活动态降亮)。初值必须 true:主窗口以
  // visible:false 创建、由 auto_refresh 才 show,焦点事件未到时若默认 false 会一打开就死灰。
  const [windowFocused, setWindowFocused] = React.useState(true)
  // 桌面端:模态遮罩等效压暗态(按钮挂 z-max=10003 盖不住 z-modal=2000 遮罩,只能自压)
  const [modalDim, setModalDim] = React.useState<ModalDimState>(getModalDimState)
  const { active: dimActive, color: dimColor } = modalDim
  // 桌面端:关闭询问弹窗进行中(点 × → Rust 询问"隐藏/退出/取消")。此期间抑制三按钮的
  // 两种压暗(失焦 gray + 模态遮罩层):它本身就是窗口的焦点交互,其遮罩不该压暗触发它的控件,
  // 否则点 × 瞬间按钮会闪一下深灰又复原(用户可见瑕疵)。信号来自两个同刻事件(见下方 effect):
  // `desktop-close-requested`(点 × 当帧,经 use-desktop.ts 转 DOM 事件)与 `desktop-close-ask`
  // (CloseChoiceDialog 渲染/收口广播),事件名三处同形由 check-desktop-event-wiring.mjs 对账。
  const [closeAskOpen, setCloseAskOpen] = React.useState(false)
  // 关闭询问进行中强制维持"活动 + 无模态压暗"外观;其余情况沿用原逻辑(失焦/模态两态不变)。
  const effectiveWindowInactive = closeAskOpen ? undefined : windowFocused ? undefined : 'true'
  const effectiveDimActive = closeAskOpen ? false : dimActive

  // 拖拽 + 双击最小化:拖拽实现见 lib/window-drag.ts(2026-09-21 按下即拖改造);
  // 双击的收口见下方捕获阶段 effect(2026-12-09 李总要求双击顶栏空白区最小化)。

  // 监听 Tauri 最大化事件
  React.useEffect(() => {
    if (!isDesktop) return
    let cancelled = false
    let maximizeEventArrived = false
    const unlisten = onMaximizeChange((maximized) => {
      maximizeEventArrived = true
      if (!cancelled) setIsMaximized(maximized)
    })
    // 与下方焦点态同一条认识:**resize 只报"变化"不报现状**,所以挂载时必须补查一次初值。
    // 这不是理论场景 —— Rust 侧启动时按持久化键直接 `window.maximize()`
    // (apps/desktop/src-tauri/src/lib.rs:1354-1357),窗口可以**在本次订阅之前**就已是最大化;
    // 缺这一步时按钮显示"最大化"而它其实已最大化(点下去反而还原),且 8 向缩放区照常挂上。
    // 事件已先到则丢弃补查值 —— 晚回来的初不得覆盖刚发生的事件。
    void isWindowMaximized()
      .then((maximized) => {
        if (!cancelled && !maximizeEventArrived) setIsMaximized(maximized)
      })
      .catch((err: unknown) => {
        // 读不到初值就维持改动前的行为(等下一次 resize),但必须喊出来:
        // 静默吞掉会让"补查失效"表现得像"窗口没最大化"。
        console.warn('[GlobalTopBar] 最大化初值补查失败,维持 resize 事件驱动:', err)
      })
    return () => {
      cancelled = true
      unlisten()
    }
  }, [isDesktop])

  // 桌面端专属:模态遮罩压暗 + 窗口焦点态(浏览器端不订阅,零常驻开销、零行为变化)
  React.useEffect(() => {
    if (!isDesktop) return
    let cancelled = false
    let focusEventArrived = false
    const unsubscribeDim = subscribeModalDim(setModalDim)
    const unlistenFocus = onWindowFocusChange((focused) => {
      focusEventArrived = true
      setWindowFocused(focused)
    })
    // 关闭询问开/合:与 CloseChoiceDialog 对齐,询问期间抑制三按钮压暗(见 closeAskOpen 注释)。
    // 两套信号互补、从两个时刻夹死,彻底根除闪灰的时序缝隙:
    //  1) `desktop-close-requested`(Rust 问「点关闭要怎么办」的同刻事件,经 use-desktop.ts 转 DOM
    //     CustomEvent 原样派发,无 detail):点 × 的**那一帧**就置位 → 即便 Rust 防关闭期间窗口瞬失焦
    //     的 `tauri://blur` 先到,因 closeAskOpen 已真,失焦降亮被短路,决无哪怕一帧灰窗。
    //  2) `desktop-close-ask`(CloseChoiceDialog 渲染/收口时广播):open:true 作冗余兜底,open:false
    //     负责复位(cancel/quit/hide 三种收口都过 answer() 广播)。
    const onCloseRequested = (): void => {
      setCloseAskOpen(true)
    }
    const onCloseAsk = (e: Event) => {
      const detail = (e as CustomEvent<{ open: boolean }>).detail
      if (detail && typeof detail.open === 'boolean') setCloseAskOpen(detail.open)
    }
    window.addEventListener('desktop-close-requested', onCloseRequested)
    window.addEventListener('desktop-close-ask', onCloseAsk)
    // 事件只报"变化"不报现状,故挂载时补查一次初值;已收到事件则丢弃(避免用旧值覆盖新状态)
    void isWindowFocused().then((focused) => {
      // 关键修复(2026-10-17):窗口以 visible:false 创建、由 auto_refresh 才 show。
      // 挂载瞬间探测常赶在窗口真正现身+聚焦之前返回 false,若据此把初值 true 覆盖成
      // false,就会「一打开就死灰一下」再被焦点事件救回(浅色模式尤明显)。
      // 策略:探测只能「确认聚焦」(false 当未知忽略),真实失焦一律交给焦点事件驱动。
      if (!cancelled && !focusEventArrived && focused) setWindowFocused(true)
    })
    return () => {
      cancelled = true
      unsubscribeDim()
      unlistenFocus()
      window.removeEventListener('desktop-close-requested', onCloseRequested)
      window.removeEventListener('desktop-close-ask', onCloseAsk)
    }
  }, [isDesktop])

  // 2026-08-01 立:动态测量搜索按钮 left,设置 --topbar-content-left CSS 变量。
  //
  // 根治背景:工作区卡片(MainShell)需与顶栏搜索按钮左对齐。移动端(<1024px)顶栏
  // 第 0 个元素是 mobileMenu(ml-1.5 w-9 gap-1=46px),把搜索按钮挤到 left=46px;
  // 桌面端(≥1024px)mobileMenu hidden,搜索按钮 left=0。工作区卡片需 pl=搜索按钮 left 才对齐。
  //
  // 旧方案(已废弃):globals.css 硬编码 --topbar-content-left: calc(0.375rem+2.25rem+0.25rem)=46px,
  // @media (min-width:1024px) 覆盖为 0px。问题:46px 完全依赖 mobileMenu 的 ml-1.5/w-9/gap-1
  // 三个 Tailwind 类,一旦 mobileMenu 样式变化(如改 ml-2/w-10)立刻失效,需手动同步两个文件
  // → 这就是"反反复复修不好"的根因(跨组件隐式耦合契约,无显式约束)。
  //
  // 新方案(根治):用 ResizeObserver 动态测量搜索按钮的实际 left,设置到 --topbar-content-left
  // (inline style 优先级最高,覆盖 globals.css 的 SSR fallback)。工作区卡片自动跟随 mobileMenu
  // 样式变化,无需手动同步。globals.css 的硬编码保留作为 SSR 首屏 fallback(JS 未执行时防错位)。
  //
  // 测量原理:searchRect.left - innerRect.left = 搜索按钮相对于内层 flex 容器的 left
  //   = 搜索按钮相对于 work-area-portal-root 的 left(内层 flex 紧贴 work-area left=0,顶栏外层无 px padding)
  // 工作区卡片 left = workArea.left + pl(CSS 变量) = searchBtn.left → 对齐。
  //
  // 触发场景覆盖:
  // 1. 首次 measure + 两次 setTimeout(100ms/500ms):兜底 Suspense lazy-loaded 搜索按钮挂载
  // 2. ResizeObserver:内层 flex 容器尺寸变化触发(如 TagsView 标签数量变化)
  // 3. matchMedia(640px):移动端↔桌面端切换触发(mobileMenu 可见性变化,ResizeObserver 不监听 display:none)
  // 4. window resize:视口宽度变化触发(保险)
  React.useEffect(() => {
    const inner = topbarInnerRef.current
    if (!inner) return
    const measure = () => {
      const searchBtn = inner.querySelector('[data-topbar-search-btn]')
      if (!(searchBtn instanceof HTMLElement)) return
      const innerRect = inner.getBoundingClientRect()
      const searchRect = searchBtn.getBoundingClientRect()
      const offset = Math.round(searchRect.left - innerRect.left)
      // 2026-12-03:窄视口(<640px)恒写 0。手机侧栏自 2026-11-29 起常驻 60px 图标条,
      // 顶栏汉堡虽然还在第一格(把搜索按钮挤到 106),但内容卡片若再让 46px,左侧就会
      // 多出一条 46px 竖向空白(用户实报)。对齐搜索按钮的价值 << 横向可用宽度。
      const applied = window.innerWidth < 640 ? 0 : offset
      document.documentElement.style.setProperty('--topbar-content-left', `${applied}px`)
    }
    measure()
    const t1 = setTimeout(measure, 100)
    const t2 = setTimeout(measure, 500)
    const ro = new ResizeObserver(measure)
    ro.observe(inner)
    // 2026-09-07 阈值 1024→768,2026-10-11 再下调 768→640(原因:Trae IDE 内置浏览器
    // ~718px 窄面板落在 768 断点内,桌面侧栏被 CSS 整条隐藏、只剩顶栏汉堡):mobileMenu
    // 汉堡按钮 min-[640px]:hidden,测量重算触发点需与按钮可见性切换点一致(<640px 才有 46px 偏移)
    const mql = window.matchMedia('(min-width: 640px)')
    mql.addEventListener('change', measure)
    return () => {
      clearTimeout(t1)
      clearTimeout(t2)
      ro.disconnect()
      mql.removeEventListener('change', measure)
    }
  }, [])

  // 过滤菜单项(按 label / id 模糊匹配)
  const filteredGroups = React.useMemo(() => {
    const q = plusQuery.trim().toLowerCase()
    if (!q) return PLUS_MENU_GROUPS
    return PLUS_MENU_GROUPS.map((g) => ({
      ...g,
      items: g.items.filter(
        (i) => i.key.toLowerCase().includes(q) || t(`topBar.${i.key}`).toLowerCase().includes(q),
      ),
    })).filter((g) => g.items.length > 0)
  }, [plusQuery, t])

  // flatItems:展开为一维数组,用于键盘导航 ↑↓←→ 计算 activeIndex + 九宫格渲染
  const flatItems = React.useMemo(() => filteredGroups.flatMap((g) => g.items), [filteredGroups])

  // 2026-12-04 修(报告 P1-26):命令面板此前只有 Ctrl+Shift+P 知道,界面上零入口。
  // 这里在 Plus 弹层底部给一枚可点击行,派发 GlobalHooksProvider 已监听的同一事件
  // (global-shortcut:open-plus)—— 不另开第二套打开路径,也不新建 store。
  const openCommandPalette = () => {
    setPlusOpen(false)
    setPlusQuery('')
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new Event('global-shortcut:open-plus'))
    }
  }

  // 处理菜单项点击(键盘 Enter 或鼠标点击共用)
  const handleAction = (action: PlusMenuAction) => {
    setPlusOpen(false)
    setPlusQuery('')
    if (action.setIdeTab) {
      setActiveTopTab(action.setIdeTab)
    }
    if (action.toggleWorkPanel) {
      const store = useWorkPanelStore.getState()
      // 桌面端「浏览器」：打开面板时确保有那唯一一个「浏览器」标签(2026-10-24);
      // 没有就建一个空标签，避免出现面板空着、要再点一次 + 才有浏览器的两段式。
      const opening = !store.open
      toggleWorkPanel()
      if (opening && isTauri() && !store.tabs.some((t) => t.state.mode === 'docked')) {
        store.openDockedTab('about:blank')
      }
    }
    if (action.href) {
      navigate(action.href)
    }
  }

  // 2026-09-15 迁移 PortalPanel:原手写 mousedown 外点关闭 effect 已删除,
  // 统一由 PortalPanel 的 onClose 提供(Escape + 外点 mousedown/touchstart)。
  // 注意:Escape 关闭仍保留在下方合并 keydown 监听器(↑↓←→/Enter/Esc 一套),
  // PortalPanel 的 Escape 与之等价,双保险无副作用。

  // Plus 弹窗:打开后聚焦搜索框 + 重置 activeIndex
  React.useEffect(() => {
    if (!plusOpen) return
    setPlusQuery('')
    setActiveIndex(0)
    const id = requestAnimationFrame(() => plusInputRef.current?.focus())
    return () => cancelAnimationFrame(id)
  }, [plusOpen])

  // 过滤结果变化时重置 activeIndex(避免超出范围)
  React.useEffect(() => {
    if (activeIndex >= flatItems.length) {
      setActiveIndex(0)
    }
  }, [flatItems.length, activeIndex])

  // 2026-09-09 1-6 统一命令面板:Ctrl+Shift+P(open-plus 事件)改由 GlobalHooksProvider
  // 转发到统一 CommandPalette(命令注册表 21 项 + MRU),GlobalTopBar 不再监听,
  // 避免双面板同时打开。Plus 按钮的鼠标点击弹窗(下方 onClick)保留原交互。

  // Plus 弹窗:↑↓←→ 九宫格导航 / Enter 确认 / Esc 关闭(合并到单一监听器,避免多个 keydown)
  // 2026-07-30 九宫格改造:↓↑ 按行跳(±3 列数),←→ 按列跳(±1),环形回绕适配过滤后非 9 项场景
  React.useEffect(() => {
    if (!plusOpen) return
    // 层栈注册:open → 入栈(成为栈顶);close/unmount → 出栈。
    pushOverlay(PLUS_POPOVER_OVERLAY_ID)
    const COLS = 3 // 九宫格列数,与 grid-cols-3 对齐
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        // 只让栈顶那一层消费 Esc:多层同时打开时,一次 Esc 关最上层
        if (!isTopOverlay(PLUS_POPOVER_OVERLAY_ID)) return
        setPlusOpen(false)
        setPlusQuery('')
      } else if (e.key === 'ArrowDown') {
        e.preventDefault()
        setActiveIndex((i) => (flatItems.length ? (i + COLS) % flatItems.length : 0))
      } else if (e.key === 'ArrowUp') {
        e.preventDefault()
        setActiveIndex((i) =>
          flatItems.length ? (i - COLS + flatItems.length) % flatItems.length : 0,
        )
      } else if (e.key === 'ArrowRight') {
        e.preventDefault()
        setActiveIndex((i) => (flatItems.length ? (i + 1) % flatItems.length : 0))
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault()
        setActiveIndex((i) =>
          flatItems.length ? (i - 1 + flatItems.length) % flatItems.length : 0,
        )
      } else if (e.key === 'Enter') {
        e.preventDefault()
        const item = flatItems[activeIndex]
        if (item) handleAction(item)
      }
    }
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('keydown', onKey)
      popOverlay(PLUS_POPOVER_OVERLAY_ID)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [plusOpen, flatItems, activeIndex])

  const handleMinimize = async () => {
    await minimizeWindow()
  }
  const handleToggleMax = async () => {
    const next = await toggleMaximizeWindow()
    setIsMaximized(next)
  }
  const handleClose = async () => {
    await closeWindow()
  }

  /**
   * 顶栏空白区域拖拽(2026-09-21 用户要求"直接点击就可以拖拽,不需要长按")。
   * 按下即拖的实现与理由见 lib/window-drag.ts。
   */
  const handleDragRegionMouseDown = (e: React.MouseEvent) => {
    if (!isDesktop || e.button !== 0) return
    if (!isDraggableBlankArea(e.target as HTMLElement)) return
    armWindowDragOnFirstMove(e.screenX, e.screenY)
  }

  /**
   * 顶栏双击 → **最小化**(2026-12-09 李总实报"双击窗口顶部区域不能触发最小化";
   * 2026-12-10 二轮把范围从"空白区"放大到"整条顶栏减真控件")。
   *
   * 为什么不用 `onDoubleClick` 收口:顶栏带 `data-tauri-drag-region`,
   * Tauri 注入的 drag.js 在**每个 mousedown** 上就发 `start_dragging` 进原生移动循环,
   * 第二个 mousedown 又被 drag.js 判成 `internal_toggle_maximize` —— 一次双击里
   * "拖拽接管 + 两次最大化和还原"互相抵消,用户看到的就是**毫无反应**(实测:
   * 双击后窗口只从 1656×681 退回 1590×729 的还原矩形,既没最大化也没最小化)。
   *
   * 收口点因此放在 document 的**捕获阶段**:自己按时间/位移判双击,命中就
   * stopPropagation 把 drag.js 的第二次 `internal_toggle_maximize` 和 React 冒泡
   * 一起掐掉,再发一次 minimize。单击不拦截 —— 原生拖拽仍然是按下即跟手,不回到
   * "位移 3px 才启动、窗口滞后约 40px" 的旧路径(见 TagsView 同名注释的实测)。
   */
  React.useEffect(() => {
    if (!isDesktop) return
    const DOUBLE_CLICK_MS = 500
    const DOUBLE_CLICK_SLOP_PX = 6
    const onMouseDownCapture = (e: MouseEvent) => {
      if (e.button !== 0) return
      const target = e.target
      if (!(target instanceof HTMLElement)) return
      const bar = dragRegionRef.current
      if (!bar) return
      // 2026-12-10 三轮(李总"双击窗口顶部区域"仍偶发没反应):命中范围从"target 落在
      // 顶栏元素内"改成"顶栏那条水平带"——整宽、clientY ≤ 顶栏下沿即可。原因是新工作区
      // 布局把工作卡片顶到了 y≈18px,盖住顶栏下半截:双击卡片头部时 target 是卡片元素,
      // bar.contains(target) 恒为 false,顶部 50px 里只剩最上面一条 10px 缝能用。
      const barRect = bar.getBoundingClientRect()
      if (!barRect.height) return
      if (e.clientY > barRect.bottom) return
      // 2026-12-10 李总二轮反馈"双击顶部区域没反应"：只认"空白区"太窄 ——
      // 空白区实际只剩标签右侧那一小段（标签是 <a>、logo/按钮都在排除表里），
      // 用户双击标签行或左半段自然毫无反应。双击收口改为"整条顶栏减去真控件"：
      // 按钮/输入/下拉/role=button 有自己的单击语义，双击照旧；标签(<a>)与 logo
      // 双击没有原生语义，直接让位给最小化。
      if (target.closest(TOP_BAR_DOUBLE_CLICK_EXCLUDE)) return
      const now = Date.now()
      const prev = lastTopbarPressRef.current
      if (
        prev &&
        now - prev.at <= DOUBLE_CLICK_MS &&
        Math.abs(e.screenX - prev.x) <= DOUBLE_CLICK_SLOP_PX &&
        Math.abs(e.screenY - prev.y) <= DOUBLE_CLICK_SLOP_PX
      ) {
        lastTopbarPressRef.current = null
        e.stopPropagation()
        e.preventDefault()
        void minimizeWindow()
        return
      }
      lastTopbarPressRef.current = { at: now, x: e.screenX, y: e.screenY }
    }
    document.addEventListener('mousedown', onMouseDownCapture, true)
    return () => document.removeEventListener('mousedown', onMouseDownCapture, true)
  }, [isDesktop])

  const plusLabel = t('topBar.plus')
  // 2026-07-30 用户规则:"可以做快捷键 组合键 你深度思考分析设计去做好"
  // Tooltip 显示快捷键提示(Ctrl+Shift+P 打开,VS Code 命令面板模式)
  const isMac = typeof navigator !== 'undefined' && /Mac|iPod|iPhone|iPad/.test(navigator.platform)
  const plusShortcut = isMac ? '⌘⇧P' : 'Ctrl+Shift+P'

  return (
    <>
      {/* 桌面端 8 方向 resize 热区(仅桌面端 + 非最大化状态)。
          z-index 与 MainShell 原始实现保持一致:边 9999 / 角 10000 / 窗口控制按钮 10001。

          【2026-12-09 边宽 1px → 6px;2026-12-10 二轮 → 8px 且铺满全宽:李总实报
          "顶边往下拉缩小不好使"】
          1px 在 100% 缩放下就是 1 个物理像素,鼠标压不中;压不中时落点掉进顶栏那层
          `data-tauri-drag-region`,于是"往下拉"变成整窗下移,而不是把窗口缩矮。
          8px:Windows 自带可缩放边框是 SM_CYFRAME(100% 下 4px),8px 留一倍余量;
          正好吃满顶栏 pt-2 的 8px 空白,不盖 36px 按钮行。此前左右各留 32px(给 8px 角
          让位)导致 x∈[8,32] 这段顶着"死区",二轮改成全宽铺满,四角 12px 叠在最上层。
          原生那条路在这扇窗上**结构上不可达**:tao 只在顶边 5px 返回 HTTOP,而这 5px 被
          WebView2 子窗整体覆盖(实测 WindowFromPoint 恒为 Chrome_RenderWidgetHostHWND),
          窗口自身的 DWM 边框又整条落在屏幕上方(窗在 y=-1),所以顶边只能由这层 DOM 热区接手。

          【2026-12-10 三轮:底边加高到 12px、底角 16px】真机实测底边有一圈"死带"——
          窗口保留着 WS_THICKFRAME,系统命中测试在最外 ~6(CSS)px 先返回 HTBOTTOM,页面根本
          收不到 mousedown,而原 8px 热区整个落在死带里 ⇒ 底边拖动等于没有。抬高到 12px 后,
          可点区(6~12px)才真正落到页面上;底角同步抬到 16px。 */}
      {isDesktop && !isMaximized && (
        <>
          <div
            onMouseDown={(e) => {
              if (e.button === 0) void beginWindowResize('n', e)
            }}
            className="fixed top-0 left-0 right-0 h-2 z-notification cursor-n-resize"
          />
          <div
            onMouseDown={(e) => {
              if (e.button === 0) void beginWindowResize('s', e)
            }}
            className="fixed bottom-0 left-0 right-0 h-3 z-notification cursor-s-resize"
          />
          <div
            onMouseDown={(e) => {
              if (e.button === 0) void beginWindowResize('w', e)
            }}
            className="fixed left-0 top-8 bottom-8 w-2 z-notification cursor-w-resize"
          />
          <div
            onMouseDown={(e) => {
              if (e.button === 0) void beginWindowResize('e', e)
            }}
            className="fixed right-0 top-8 bottom-8 w-2 z-notification cursor-e-resize"
          />
          <div
            onMouseDown={(e) => {
              if (e.button === 0) void beginWindowResize('nw', e)
            }}
            className="fixed top-0 left-0 w-3 h-3 z-loading cursor-nw-resize"
          />
          <div
            onMouseDown={(e) => {
              if (e.button === 0) void beginWindowResize('ne', e)
            }}
            className="fixed top-0 right-0 w-3 h-3 z-loading cursor-ne-resize"
          />
          <div
            onMouseDown={(e) => {
              if (e.button === 0) void beginWindowResize('sw', e)
            }}
            className="fixed bottom-0 left-0 w-4 h-4 z-loading cursor-sw-resize"
          />
          <div
            onMouseDown={(e) => {
              if (e.button === 0) void beginWindowResize('se', e)
            }}
            className="fixed bottom-0 right-0 w-4 h-4 z-loading cursor-se-resize"
          />
        </>
      )}

      {/* 顶栏(2026-07-30 第十一轮"做减法 v7"用户反馈"取消 bg-shell-panel + 把 chevron/Plus 挪到搜索按钮后面 a 标签前面"后版本)
          第十轮曾加 bg-shell-panel 跟工作区/AI 面板背景色一致(用户上一轮要求),本轮用户推翻:
          "谁让你把这个设置了背景色的?取消掉" — 顶栏恢复透明,只保留内层 36px h-9 高度。

          第十轮 flex 顺序: 搜索(在 TagsView 内) → 标签栏(在 TagsView 内) → chevron(在 TagsView 内) → Plus
          第十一轮 flex 顺序: 搜索 → chevron → Plus → 标签栏(a 标签)
          第十二轮 flex 顺序(本轮,2026-07-31 用户反馈"这两个按钮对换一下"): 搜索 → Plus → chevron → 标签栏
          为实现新顺序,搜索 + chevron 抽出为独立组件 TagsViewSearchButton / TagsViewChevronButton
          (TagsView.tsx),直接放在 GlobalTopBar 内层 flex 内,顺序由 JSX 顺序控制;
          主 TagsView 退化为只渲染 a 标签 + 关闭按钮,顺序由父级 flex 控制。

          根因(用户原话):"把 button button 这两个按钮挪到 button 后面 a 前面" → 后续"这两个按钮对换一下"
          → button(搜索) → button(添加视图) → button(更多Actions) → a(首页) → ...

          总高 50px = 8(外层 pt-2) + 36(内层 h-9) + 6(外层 pb-1.5,与下方工作区卡片间距,2026-07-30 立)。
          移动端总高 44px = 4(pt-1) + 36(h-9) + 4(pb-1),更紧凑(2026-08-01 移动端适配)。
          垂直间距统一归 GlobalTopBar 管理(MainShell 注释契约:顶部间距由 GlobalTopBar 提供)。 */}
      <div
        // 2026-09-02 修复:补 pr-2,使右上角窗口控制(关闭)按钮右缘与下方工作展示区卡片右缘对齐
        // (MainShell 工作卡片外层 pr-2 = 8px 缓冲;此前顶栏缺水平 padding 导致关闭按钮贴边凸出 8px)。
        // 仅补右侧,左侧不动:桌面端 --topbar-content-left=0、移动端动态测量 46px,顶栏搜索按钮与工作卡片
        // 左缘已自洽对齐,加 pl 反而会破坏左侧对齐。
        // 2026-09-02 修复(用户反馈"鼠标移入这个区域时为什么不显示拖拽图标可以直接拖拽"):
        // cursor-default → cursor-move。Windows 标准"窗口可拖动"语义,四向箭头明示该区域
        // 2026-09-21 用户要求:按下即拖(handleDragRegionMouseDown mousedown 直接
        // startWindowDrag),不再需要长按。交互子元素(Plus/搜索/chevron/
        // 标签 a/Min/Max/Close)均自带 cursor-pointer,自动覆盖父级 move 指针:
        // 空白区 → move 提示可拖;按钮/链接 → pointer 提示可点。
        className="pt-1 pb-1 pr-2 min-[1024px]:pt-2 min-[1024px]:pb-1.5 shrink-0 select-none cursor-move"
        // 原生拖拽区:Tauri 注入脚本在 mousedown 当下即启动窗口移动循环,零 IPC 往返延迟。
        // (JS 里 invoke start_dragging 有 ~50-90ms 启动延迟,实测会吃掉手势前几十像素,
        //  用户感知为"要按一会才跟手"。)按元素生效:子按钮/标签不带此属性,点击不受影响。
        data-tauri-drag-region
        ref={dragRegionRef}
        onMouseDown={handleDragRegionMouseDown}
      >
        {/* 第十二轮 flex 顺序契约(2026-07-31 用户反馈"这两个按钮对换一下",由 JSX 顺序控制):
            1. TagsViewSearchButton    ← 搜索按钮(36x36)
            2. <Plus>                  ← 添加视图 36x36(从原第 3 位上移)
            2.5 <TopBarEcosystemMenu>  ← 生态市场单入口 36x36(D17,2026-09-25 收敛 5 个并列市场入口)
            3. TagsViewChevronButton   ← 关闭其他/全部 36x36(tags.length===0 不渲染,从原第 2 位下移)
            4. <TagsView>              ← 标签栏(a 标签)flex-1 占满剩余空间 */}
        <div ref={topbarInnerRef} data-tauri-drag-region className="flex h-9 items-center gap-1">
          {/* 0. 移动端汉堡菜单按钮(2026-07-31 第十三轮立,GlobalShell 注入)
              - 物理上作为顶栏 flex 第一个元素,跟 TagsViewSearchButton 36x36 尺寸一致,
                杜绝 absolute 定位与顶栏子元素 z-index/stacking-context 冲突(原 bug:z-modal 也无法覆盖)
              - 桌面端 min-[1024px]:flex 隐藏,移动端 lg 以下显示 */}
          {mobileMenu}

          {/* 1. 搜索按钮(从 TagsView 抽出) */}
          <React.Suspense fallback={null}>
            <TagsViewSearchButton />
          </React.Suspense>

          {/* 1.5 统一返回键(2026-09-08 立,用户需求"所有页面的返回键彻底全部改到
              出现在搜索按钮的右侧 加号的左边,动画拉出;页面没有且不需要返回按钮时
              动画取消返回按钮显示"):
              - 唯一渲染点:工作展示区各页面经 topbar-back store 声明返回意图后在此拉出,
                未声明(首页/列表页等无需返回)时动画收起且不占布局位
              - 页面内联返回按钮已全部废除(common/BackButton 改为纯注册器) */}
          <TopBarBackButton />

          {/* 2. Plus 弹窗按钮(2026-07-30 立,替代原 Globe 按钮)
            - 视觉风格与窗口控制按钮一致(h-full w-9 rounded-md hover bg-muted/50,2026-07-30
              深度修复:之前 h-7 w-7 (28px) 跟顶栏 h-9 (36px) 矮 8px,导致"标签栏高度不对"
              的视觉效果 — Plus 按钮底部露出 4px 空隙,标签栏高度看起来参差不齐。改 h-full w-9
              后跟顶栏 36px 严格一致 36x36 正方形,消除"双重高度设定/冲突设定"问题(用户原话))
            - hover 显示加号图标 + 向下箭头
            - 点击展开 8 项菜单(分 3 组:视图/工具/设置;设置项 2026-08-14 已提取为顶栏独立按钮)
            - 弹窗内含搜索框(过滤菜单项)+ 快捷键提示
            - 走 workPanel toggle / IDE setActiveTopTab / router.push 三类动作 */}
          <div ref={plusRef} className="relative h-full shrink-0">
            <Tooltip content={`${plusLabel} (${plusShortcut})`} side="bottom">
              <button
                type="button"
                onClick={() => setPlusOpen((o) => !o)}
                aria-label={plusLabel}
                aria-haspopup="menu"
                aria-expanded={plusOpen}
                // 2026-09-02 治理:自写 popover trigger 加 data-state,让 globals.css:1090
                // `button[data-state='closed']:focus-visible { box-shadow: none }` 抑制关闭后
                // 焦点环常驻。详见 scripts/check-popover-trigger-data-state.mjs。
                data-state={plusOpen ? 'open' : 'closed'}
                // 2026-07-30 第十轮"做减法 v6"(用户反馈"Plus/chevron-down/窗口控制 按钮应跟搜索按钮一致"):
                // - 改 w-7 → w-9(36px) 跟搜索按钮对齐,4 类按钮全部 36x36 正方形
                // 2026-07-30 用户规则:"应该有背景色设定啊 全局统一 hover时突出"
                //   - 默认 bg + hover 已提到 TOPBAR_BTN_BASE 统一
                //   - active 态:plusOpen 时 bg-accent text-foreground(属于状态指示,保留覆盖)
                // 2026-08-01 用户规则:"暗色模式下背景色应该跟工作内容展示区底背景色一致"
                //   - 暗色非 active 态用 bg-shell-panel(与 MainShell 工作区卡片同色),亮色保留 bg-card
                //   - active 态(plusOpen)仍用 bg-accent 突出,不被 dark:bg-shell-panel 覆盖
                className={cn(
                  TOPBAR_BTN_BASE,
                  TOPBAR_BTN_W9,
                  plusOpen ? 'bg-accent text-foreground' : 'dark:bg-shell-panel',
                )}
              >
                <Plus className="h-3.5 w-3.5" />
              </button>
            </Tooltip>

            {/* 2026-09-15 迁移 PortalPanel:原 plusRect 快照 + inline fixed 定位 +
                ResizeObserver 快照测量已删除,位置由 PortalPanel 依据 plusRef 实时计算
                (滚动/resize 自动跟随,修复"滚动时菜单不跟随"的已知缺陷)。
                保留 header 层级:zIndexClassName="z-header"(globals.css @layer utilities 已有该 token)。
                原 onMouseDown stopPropagation 陷阱(2026-08-01)不再需要:
                PortalPanel 外点关闭自动排除面板内部点击,菜单项 click 正常触发。 */}
            <PortalPanel
              open={plusOpen}
              anchorRef={plusRef}
              onClose={() => {
                setPlusOpen(false)
                setPlusQuery('')
              }}
              side="bottom"
              align="end"
              gap={4}
              role="menu"
              testId="global-topbar-plus-menu"
              // 2026-10-17 根治:顶栏下拉 portal 到 body,与侧栏(z-sticky=990)同层竞争;
              // 原 z-header(100) < 990,菜单向左展开越过硬栏左缘即被侧栏遮挡。
              // 改用 header 下拉专用 token 语义 z-max(=10003,tokens.css --header-dropdown-z-index 同源)。
              zIndexClassName="z-max"
              className={cn(
                'rounded-xl border border-stroke-strong bg-popover p-1 text-popover-foreground shadow-elevation-md',
                // 移动端:弹窗宽度约束为视口宽度减去边距,最大 288px
                isMobile ? 'w-[calc(100vw-2rem)] max-w-72' : 'w-72',
              )}
            >
              {/* 搜索框(统一共享 SearchInput,圆角输入井唯一样式来源) */}
              <div className="px-1 pb-1 pt-0.5">
                <SearchInput
                  ref={plusInputRef}
                  value={plusQuery}
                  onChange={(e) => setPlusQuery(e.target.value)}
                  placeholder={t('viewSwitcher.searchPlaceholder')}
                  size="sm"
                  wrapperClassName="w-full"
                />
              </div>
              {flatItems.length === 0 ? (
                <div className="px-3 py-4 text-center text-label text-muted-foreground">
                  {t('viewSwitcher.noMatch')}
                </div>
              ) : (
                // 2026-07-30 九宫格改造(用户规则:"把这个下拉窗里的一行行按钮编程九宫格的样式 9个正方形")
                // 9 项菜单 3×3 网格排列,每个格子 aspect-square 正方形(图标在上 + 文字在下)
                // 空间利用:垂直列表 376px 高 → 九宫格 288px 高,节省 23%;宽度 256→288(+12px 容纳 3 列)
                // 分组标题去掉(九宫格本身就是视觉组织,分组标题在 9 项场景下增加阅读噪音)
                <div className="grid grid-cols-3 gap-1 p-1">
                  {flatItems.map((item, idx) => {
                    const Icon = item.icon
                    const isActive = idx === activeIndex
                    return (
                      <button
                        key={item.key}
                        type="button"
                        role="menuitem"
                        aria-current={isActive ? 'true' : undefined}
                        onClick={() => handleAction(item)}
                        // 鼠标 hover 时同步 activeIndex(键盘 ↑↓←→ 跟鼠标 hover 联动)
                        onMouseEnter={() => setActiveIndex(idx)}
                        className={cn(
                          'relative flex aspect-square flex-col items-center justify-center gap-1 rounded-md p-2 text-center transition-colors focus:outline-none',
                          isActive
                            ? 'bg-accent text-foreground'
                            : 'text-muted-foreground hover:bg-muted/50 hover:text-foreground focus:bg-muted/50 focus:text-foreground',
                        )}
                      >
                        <Icon className="h-4 w-4 shrink-0" />
                        <span className="text-size-badge leading-tight">
                          {t(`topBar.${item.key}`)}
                        </span>
                        {/* 快捷键角标(仅"设置"项):右上角小标,不占格子主空间 */}
                        {item.shortcut && (
                          <span className="absolute right-1 top-1 text-size-badge opacity-40">
                            {item.shortcut}
                          </span>
                        )}
                      </button>
                    )
                  })}
                </div>
              )}
              {/* 2026-12-04 修(P1-26):命令面板的可见入口。此前只有 Ctrl+Shift+P 知道,
                  鼠标用户找不到「搜索全部功能」这条路。点击关闭本弹层并打开命令面板。 */}
              <button
                type="button"
                onClick={openCommandPalette}
                data-testid="global-topbar-command-palette-entry"
                className="font-[weight:inherit] mt-1 flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-label text-muted-foreground transition-colors hover:bg-muted/50 hover:text-foreground focus-visible:bg-muted/50 focus-visible:text-foreground focus-visible:outline-none"
              >
                <Search className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span className="min-w-0 truncate">{t('topBar.commandPalette')}</span>
                <span className="ml-auto shrink-0 whitespace-nowrap text-size-badge text-muted-foreground/60">
                  {plusShortcut}
                </span>
              </button>
              {/* 底部快捷键提示(2026-07-30 用户规则:"做好快捷键写上也行啊")
                  无 border-t(§4 禁止分割线),用 mt-1 间距 + 低对比度文字视觉分隔
                  2026-07-30 升级:加入 Ctrl+Shift+P 全局打开提示,让用户知道命令面板入口
                  (VS Code 用户最熟悉的快捷键,接入 useGlobalShortcuts 后被 Ctrl+/ 帮助面板自动收录) */}
              <div className="mt-1 flex items-center gap-3 px-3 py-1.5 text-size-badge text-muted-foreground/70">
                <span>↑↓←→ 导航</span>
                <span>↵ 确认</span>
                <span>Esc 关闭</span>
              </div>
            </PortalPanel>
          </div>

          {/* 2.4 通知铃铛(2026-12-04 修报告 P1-29):登录后显示,桌面可见,手机端隐藏 */}
          <TopBarNotificationBell />

          {/* 2.5 生态市场单入口(D17 收敛,2026-09-25):顶栏原先并列的 5 个市场入口
              (/ai-skills /mcp-store /capability-market /skills/market /connectors)
              收敛为这 1 个入口;弹层首项指向 /ecosystem 聚合页,其下保留 5 条分组直达,
              老 URL 一律继续可达(路由未改、未加跳转表、未隐藏任何页面)。 */}
          <TopBarEcosystemMenu />

          {/* 3. chevron 关闭其他/全部 按钮(从 TagsView 抽出,2026-07-31 第十二轮挪到 Plus 后面) */}
          <React.Suspense fallback={null}>
            <TagsViewChevronButton />
          </React.Suspense>

          {/* 4. 标签栏(2026-07-30 第十一轮"做减法 v7"用户反馈"a 标签在 chevron/Plus 后面"后位置)
            flex-1 占满剩余空间,只渲染 a 标签 + 关闭按钮(无搜索/无 chevron,已抽出为独立组件)
            2026-08-12 去掉 overflow-hidden:配套 TagsView active 态改用 outline 外描边,
            1px outline 上下方向会被 overflow-hidden 裁掉,必须放开让 outline 真外露
            2026-10-12:溢出裁剪已移入 TagsView 行内(overflow-x-auto 滚动容器,行盒上下各扩
            4px 容纳 2px 外描边),本 wrap 保持无 overflow 裁剪,详见 TagsView 行内注释。
            2026-10-17:原 pl-0.5 预留证伪移除 —— 裁剪边界在 TagsView 行盒自身 padding box,
            wrap 留白救不了首个标签左描边被裁(用户截图实证),描边预留已移入行内
            pl-0.5 pr-0.5,详见 TagsView.tsx 行盒注释 ③ */}
          <React.Suspense fallback={null}>
            <div className="flex h-full min-w-0 flex-1 items-center">
              <TagsView />
            </div>
          </React.Suspense>

          {/* 4.5 窗口置顶开关(2026-11-18 立):桌面端专属,状态由宿主偏好持久化。
              放在标签栏之后、窗口控制按钮之前,跟 Min/Max/Close 同一簇 36×36 按钮。
              宿主不支持该偏好 / 偏好未就绪时组件自己返回 null(不占位)。 */}
          {/* 更新重启迷你按钮的挂载点:置顶钮左侧。空时 display:contents 不占宽/不插 gap。 */}
          <div id="update-ready-mini-slot" className="contents" />
          <TopBarPinButton />

          {/* 窗口控制按钮(Min/Max/Close),仅桌面端 isDesktop
            z-max:高于 8 方向 resize 区域(z-9999/10000)
            2026-07-30 深度修复"双重高度设定/冲突设定"(用户反馈):之前容器 h-7 (28px) 跟
            顶栏 h-9 (36px) 矮 8px,导致桌面端窗口控制按钮区域"塌陷",跟右侧 Plus 按钮
            视觉参差。改 h-full 后容器跟顶栏 36px 严格一致,内部 WindowControlButton 同步
            h-full 撑满容器,消除容器+按钮的"双重高度"残留风险。 */}
          {isDesktop && (
            <div
              // 必须显式 auto:Radix 模态 Dialog 打开时把 body 内联置 pointer-events:none
              // (react-dismissable-layer 的 disableOutsidePointerEvents),容器/按钮继承即失效,
              // 未登录时被登录窗挡住就关不掉应用。压暗层自身 pointer-events-none 不会挡点击。
              className="relative z-max pointer-events-auto flex h-full shrink-0 items-center gap-0.5 rounded-md"
              data-window-controls
              data-modal-dim={effectiveDimActive ? '1' : undefined}
              data-window-inactive={effectiveWindowInactive}
              data-close-ask={closeAskOpen ? 'true' : undefined}
            >
              {/* 模态遮罩"等效压暗"层(2026-09-22 立,同族第 3 次复发):
                  按钮容器挂 z-max=10003(必须高过 resize 抓手 z-loading=10000,否则右上角拖不动
                  窗口),顶栏外层又不形成 stacking context → z-modal=2000 的遮罩永远盖不到按钮。
                  颜色来自 DOM 实测(inline style):全站全屏遮罩 29+ 处底色各异,ui-react Sheet
                  浅色模式甚至是 bg-white/80(变亮),写死 bg-black/80 会把顶栏压成黑块。
                  激活方向 duration-0 是硬约束:遮罩 open 态禁止 fade-in 是本项目既有 blocking 守门
                  (check-z-index-guard 第 4 项),压暗必须第一帧到位;取消方向保留统一时长与遮罩
                  fade-out 同步。pointer-events-none → 模态期间三按钮依然可点(未登录也能关窗)。
                  关闭询问期间(wc-dim-exempt 已让 watcher 不激活压暗):此处再强制瞬时收起,
                  即便有残余 dim 态也禁掉取消方向的 1000ms 灰化淡出(用户可见闪灰的根因)。 */}
              <div
                aria-hidden="true"
                data-window-controls-dim
                style={{ backgroundColor: dimColor ?? 'transparent' }}
                className={cn(
                  'pointer-events-none absolute inset-0 rounded-md',
                  // 三态互斥,同一时刻只挂一组 opacity/duration,避免同特异性 class 顺序不定导致冲突:
                  //  - 关闭询问中:瞬时收起(无淡出)
                  //  - 激活:第一帧到位,禁 fade-in
                  //  - 取消:统一时长淡出,与遮罩 fade-out 同步
                  closeAskOpen
                    ? 'opacity-0 duration-0'
                    : effectiveDimActive
                      ? 'opacity-100 duration-0'
                      : 'opacity-0 transition-opacity duration-(--duration-unified) ease-unified',
                )}
              />
              <WindowControlButton
                onClick={handleMinimize}
                ariaLabel={tNav('minimize')}
                icon={<Minus className="h-3.5 w-3.5" />}
              />
              <WindowControlButton
                onClick={handleToggleMax}
                ariaLabel={isMaximized ? tNav('restore') : tNav('maximize')}
                icon={
                  isMaximized ? <RestoreIcon className="h-3 w-3" /> : <Square className="h-3 w-3" />
                }
              />
              <WindowControlButton
                onClick={handleClose}
                ariaLabel={tNav('close')}
                icon={<X className="h-3.5 w-3.5" />}
                variant="close"
              />
            </div>
          )}
        </div>
      </div>
    </>
  )
}

// ================== 子组件 ==================

/**
 * TopBarBackButton — 统一返回键(2026-09-08 立,用户需求):
 * 全站工作展示区所有页面的返回键唯一渲染点,位于顶栏搜索按钮右侧、加号左侧。
 *
 * 显隐机制(topbar-back store 驱动):
 * - 页面挂载 <BackButton /> 或调用 useTopBarBack(config) 声明返回意图 → 本按钮动画拉出
 * - 页面卸载或撤回声明(config → null)→ 动画收起,1150ms 后过渡完整播放再卸载 DOM,
 *   不在 flex 布局留下空位(收起态用 -ml-1 吃掉相邻 gap-1,搜索/加号间距与无按钮时一致)
 *
 * 拉出动画(2026-09-09 四次反馈"还是快"后大幅放缓):1000ms(1s,刻意慢速让用户
 * 明确注意到按钮出现)cubic-bezier(0.65,0,0.35,1)(easeInOutCubic,零速度起步/收尾,
 * 无"猛冲"生硬感),外层 wrapper 过渡 width 0→36px + opacity,内层 slide 层
 * translate-x -20px→0 滑出,两层叠加呈"从搜索按钮后抽出"的柔顺层次感
 * (motion-reduce 下仅淡入淡出)。
 *
 * 返回行为优先级:config.onBack(页内自定义返回,如详情→列表)> router.back()>
 * router.push(config.fallbackHref ?? '/')(无历史记录时的降级)。
 */
function TopBarBackButton() {
  const tCommon = useTranslations('common')
  const router = useRouter()
  const config = useTopBarBackStore((s) => s.config)
  // 两态动画状态机:mounted 控制 DOM 挂载(收起动画需要 DOM 存在),expanded 控制展开
  const [mounted, setMounted] = React.useState(!!config)
  const [expanded, setExpanded] = React.useState(false)

  React.useEffect(() => {
    if (config) {
      setMounted(true)
      // 双 rAF:确保先以 0 宽态完成挂载,下一帧再展开,否则过渡不会触发(直接跳到终态)
      let raf2 = 0
      const raf1 = requestAnimationFrame(() => {
        raf2 = requestAnimationFrame(() => setExpanded(true))
      })
      return () => {
        cancelAnimationFrame(raf1)
        cancelAnimationFrame(raf2)
      }
    }
    setExpanded(false)
  }, [config])

  React.useEffect(() => {
    if (mounted || config) return
    // 1150ms > 统一动效 token 1000ms(--duration-unified),确保收起过渡完整播放后再卸载 DOM
    const timer = setTimeout(() => setMounted(false), 1150)
    return () => clearTimeout(timer)
  }, [mounted, config])

  const handleBack = React.useCallback(() => {
    const cfg = useTopBarBackStore.getState().config
    if (!cfg) return
    if (cfg.onBack) {
      cfg.onBack()
      return
    }
    if (typeof window !== 'undefined' && window.history.length > 1) {
      router.back()
      return
    }
    // 无 H5 历史且跑在 App 内 WebView：让原生收掉承载页，不要用 router.push 硬造一条
    // 无返回栈的 H5 记录。普通浏览器没有桥，post 返回 false，仍走 fallbackHref。
    if (
      typeof window !== 'undefined' &&
      postWebviewBridgeEvent(
        createWebviewBridgeEvent({ type: 'nav', action: 'back', status: 'ok' }),
      )
    ) {
      return
    }
    router.push(cfg.fallbackHref ?? '/')
  }, [router])

  if (!mounted) return null

  return (
    <div
      aria-hidden={!expanded}
      data-testid="topbar-back-button"
      // 2026-09-09 四次反馈"还是快":500ms → 1000ms(1s,刻意慢速让用户注意到),
      // 曲线 easeInOutCubic(cubic-bezier(0.65,0,0.35,1),零速度起步/收尾,
      // 无"猛冲"生硬感)。内层独立 slide 层做 translate-x -20px→0 滑出
      // (与 wrapper 宽度展开叠加,呈"从搜索按钮后抽出"的层次感;独立元素避免
      // 与 TOPBAR_BTN_BASE 的 transition-colors 属性冲突)。
      className={cn(
        'h-full shrink-0 overflow-hidden transition-[width,margin-left,opacity] duration-(--duration-unified) ease-unified motion-reduce:transition-opacity motion-reduce:duration-200',
        expanded ? 'ml-0 w-9 opacity-100' : '-ml-1 w-0 opacity-0',
      )}
    >
      <div
        className={cn(
          'h-full transition-transform duration-(--duration-unified) ease-unified motion-reduce:transition-none',
          expanded ? 'translate-x-0' : '-translate-x-5',
        )}
      >
        <Tooltip content={tCommon('back')} side="bottom">
          <button
            type="button"
            aria-label={tCommon('back')}
            tabIndex={expanded ? 0 : -1}
            onClick={handleBack}
            // 2026-09-02 治理:自写 popover trigger 加 data-state 抑制关闭后焦点环常驻(同 Plus/搜索按钮)
            data-state={expanded ? 'open' : 'closed'}
            className={cn(TOPBAR_BTN_BASE, TOPBAR_BTN_W9, 'dark:bg-shell-panel')}
          >
            {/* 2026-09-09 用户规则:箭头只需要一个向左的角,不要横线(ArrowLeft← → ChevronLeft<) */}
            <ChevronLeft />
          </button>
        </Tooltip>
      </div>
    </div>
  )
}

/**
 * TopBarEcosystemMenu — 顶栏「生态市场」单入口(D17 生态统一入口,2026-09-25 立)
 *
 * 立项背景:此前 5 个市场入口(/ai-skills /mcp-store /capability-market /skills/market
 * /connectors)在顶栏 Plus 九宫格里**并列**占 5 格,与聚合页 /ecosystem 的分组导航重复,
 * 且把"生态"这一族能力打散成 5 个平级按钮。本组件把它们收敛为 1 个入口:
 * - 弹层首项 = /ecosystem 聚合页(票面要求的"指向 /ecosystem")
 * - 其下保留 5 条分组直达,老 URL 一律继续可达(路由未改、未加跳转表、未隐藏任何页面)
 * - 复用 Plus 同一套弹层原语(PortalPanel + 层栈 overlayId + Tooltip + TOPBAR_BTN_*),
 *   **不是**第二套下拉实现
 * - 文案全部走已存在键:`nav.ecosystemHub` + `ecosystem.cards.*.title` +
 *   `ecosystem.marketsSection`(本轮词包冻结,零新增键)
 * - 无障碍:trigger 带 aria-label(入口名 + 直达项清单,由 Intl.ListFormat 按 locale
 *   拼顿号/逗号,不硬编码中文标点)+ aria-haspopup/aria-expanded + data-state(供
 *   globals.css 抑制关闭后焦点环,见 check-popover-trigger-data-state);面板内是真实
 *   `<a role="menuitem">`,Tab 与 Enter 原生可达
 */
function TopBarEcosystemMenu() {
  const tNav = useTranslations('nav')
  const tEco = useTranslations('ecosystem')
  const locale = useLocale()
  const [open, setOpen] = React.useState(false)
  const anchorRef = React.useRef<HTMLDivElement>(null)

  const hubLabel = tNav('ecosystemHub')
  /** 脱离上下文必须成立的可及名称:入口名 + 面板内 5 个直达项(无新增词包键) */
  const accessibleLabel = React.useMemo(
    () =>
      new Intl.ListFormat(locale, { style: 'narrow', type: 'conjunction' }).format([
        hubLabel,
        ...ECOSYSTEM_MARKETS.map((market) => tEco(`cards.${market.key}.title`)),
      ]),
    [hubLabel, locale, tEco],
  )

  return (
    <div ref={anchorRef} className="relative h-full shrink-0 max-[639px]:hidden">
      {/* 气泡提示只给短名(与 Plus 的"添加视图 (⌘⇧P)"同量级,避免长串撑爆 tooltip);
          完整直达清单交给 aria-label —— 视觉求短、无障碍名称须脱离上下文成立 */}
      <Tooltip content={hubLabel} side="bottom">
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          aria-label={accessibleLabel}
          aria-haspopup="menu"
          aria-expanded={open}
          // 自写 popover trigger 必须挂 data-state(同 Plus/返回键):globals.css 靠它
          // 抑制关闭后的焦点环常驻。详见 scripts/check-popover-trigger-data-state.mjs。
          data-state={open ? 'open' : 'closed'}
          data-testid="global-topbar-ecosystem-trigger"
          className={cn(
            TOPBAR_BTN_BASE,
            TOPBAR_BTN_W9,
            open ? 'bg-accent text-foreground' : 'dark:bg-shell-panel',
          )}
        >
          <LayoutGrid className="h-3.5 w-3.5" />
        </button>
      </Tooltip>

      {/* 弹层原语与 Plus 完全一致(PortalPanel:portal + 视口 clamp + Esc/外点关闭 + 层栈),
          菜单/选项列表档内边距 p-1(见 AGENTS.md §4 浮动弹层内边距规范) */}
      <PortalPanel
        open={open}
        anchorRef={anchorRef}
        onClose={() => setOpen(false)}
        side="bottom"
        align="end"
        gap={4}
        role="menu"
        overlayId={ECOSYSTEM_POPOVER_OVERLAY_ID}
        testId="global-topbar-ecosystem-menu"
        // 2026-10-17 根治:同 Plus 菜单,z-header(100) 会被侧栏 z-sticky(990) 遮挡,改 z-max
        zIndexClassName="z-max"
        className={cn(
          'w-60 max-w-[calc(100vw-2rem)] rounded-xl border border-stroke-strong bg-popover p-1 text-popover-foreground shadow-elevation-md',
        )}
      >
        <Link
          href={ECOSYSTEM_HUB_HREF}
          role="menuitem"
          aria-label={hubLabel}
          data-testid="global-topbar-ecosystem-hub"
          onClick={() => setOpen(false)}
          className={ECOSYSTEM_MENU_ITEM_CLASS}
        >
          <LayoutGrid className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span className="min-w-0 truncate">{hubLabel}</span>
        </Link>

        {/* 分组标题(非分割线:§4 禁 border-t,用 mt 间距 + 低对比文字分隔) */}
        <div className="mt-1 px-2 pt-1 pb-0.5 text-size-badge font-medium text-muted-foreground/70">
          {tEco('marketsSection')}
        </div>

        {ECOSYSTEM_MARKETS.map((market) => {
          const Icon = market.icon
          const label = tEco(`cards.${market.key}.title`)
          return (
            <Link
              key={market.key}
              href={market.href}
              role="menuitem"
              aria-label={label}
              onClick={() => setOpen(false)}
              className={ECOSYSTEM_MENU_ITEM_CLASS}
            >
              <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span className="min-w-0 truncate">{label}</span>
            </Link>
          )
        })}
      </PortalPanel>
    </div>
  )
}

/** 弹层菜单项共享类(h-8 紧凑档 + icon/中文同行 translateY 补偿,同 Plus 九宫格的色板) */
const ECOSYSTEM_MENU_ITEM_CLASS =
  'flex h-8 w-full items-center gap-2 rounded-md px-2 text-xs text-muted-foreground transition-colors hover:bg-muted/50 hover:text-foreground focus:bg-muted/50 focus:text-foreground focus:outline-none [&>span]:translate-y-[var(--text-vcenter-offset)]'

/** 窗口控制按钮(Min/Max/Close) — 2026-07-30 第十轮"做减法 v6"
 *  - 改用共享 TOPBAR_BTN_BASE + TOPBAR_BTN_W9(36px 方块,跟搜索/Plus/chevron-down 4 类按钮全部正方形)
 *  - variant === 'close' 保留红色 hover 样式(差异项,关闭按钮需特别视觉警示)
 *  - 2026-09-02 晚(19:31 用户反馈"背景红色不够红,图标也不够纯白或纯黑"):
 *    推翻上午"16/64 律克制"决定,直接上实心红底 + 纯白图标 —— 与 Windows 11 原生关闭按钮
 *    hover(#c42b1c 红底白 X)同构。背景 hover/focus-visible 用 bg-red-600(#dc2626,比 Win11
 *    更鲜亮一档,暗色背景下仍保持"红"的辨识度),active 加深 bg-red-700;图标统一纯白
 *    (红底白图标为 Win/macOS 通用惯例,深浅主题一致,不再用红字红条)。 */
function WindowControlButton({
  onClick,
  ariaLabel,
  icon,
  variant,
}: {
  onClick: () => void | Promise<void>
  ariaLabel: string
  icon: React.ReactNode
  variant?: 'close'
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={ariaLabel}
      className={cn(
        TOPBAR_BTN_BASE,
        TOPBAR_BTN_W9,
        // 窗口失焦的非活动态弱化不写在这里:见 globals.css 的
        // [data-window-controls][data-window-inactive='true'] > button 规则(原因已在那处说明)
        // 2026-07-30 用户规则:"应该有背景色设定啊 全局统一 hover时突出"
        //   - 默认 bg + hover 已提到 TOPBAR_BTN_BASE 统一(默认 hover:bg-accent)
        //   - close 变体保留红色 hover(差异项:关闭按钮需特别视觉警示),覆盖默认 hover:bg-accent
        variant === 'close'
          ? 'hover:bg-red-600 hover:text-white focus-visible:bg-red-600 focus-visible:text-white active:bg-red-700'
          : '',
      )}
    >
      {icon}
    </button>
  )
}

/** 还原图标(用 lucide-react 的 `Copy` 不可表达,自绘最小实现) */
function RestoreIcon(props: React.SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1" {...props}>
      <rect x="2.5" y="2.5" width="6" height="6" rx={rnRadius.xs} />
      <path d="M4 0.5 H10.5 V7" />
    </svg>
  )
}

export default GlobalTopBar
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
