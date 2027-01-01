// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { ChevronDown } from '@/components/icons/lucide-safe'
import * as React from 'react'
import dynamic from 'next/dynamic'
import { usePathname } from 'next/navigation'
import { useTranslations } from 'next-intl'

import { cn } from '@/lib/utils'
import { useAuthStore } from '@/stores/auth'
import { useSidebarLayoutSync } from './use-sidebar-layout-sync'
import { resolveActiveNavScope } from './sidebar-scroll-scope'
import { useNavigationStore, useOptimisticNavStore } from '@/stores/navigation'
import { useMediaQuery } from '@/hooks/use-media-query'
import { useIsoLayoutEffect } from '@/hooks/use-iso-layout-effect'
import { useFocusTrap } from '@/hooks/use-focus-trap'
import { MOBILE_MENU_OVERLAY_ID } from '@/lib/overlay-stack'
import type { SidebarChatHistoryProps } from '@/components/sidebar-chat-history'
import {
  NAV_GROUPS,
  FLAT_NAV_ITEMS,
  DOMAIN_HUB_GROUPS,
  flattenNavItems,
  isHrefActive,
} from './nav-data'
import type { SidebarProps, RegisterRef } from './types'
import { SidebarUserRow } from './SidebarUserRow'
import { NavGroupSection } from './NavGroupSection'
import { CustomNavSection } from './CustomNavSection'
import { SidebarHeader } from './SidebarHeader'
import { ScrollEdgeFades } from '@/components/common/ScrollEdgeFades'
import { SidebarMenuItem } from './SidebarMenuItem'
import { SidebarQuickActions } from './SidebarQuickActions'
import { SIDEBAR_MENU_LIST_CLASS, SIDEBAR_SECTION_CHEVRON_CLASS } from '@/lib/nav-styles'
import { useNavVisibilityFilter } from './use-nav-visibility'
import {
  SIDEBAR_COLLAPSE_EVENT,
  SIDEBAR_KEY,
  parseSidebarCollapsed,
  parseSidebarWidth,
  readStoredSidebarCollapsed,
  writeSidebarCollapsed,
} from '@/lib/sidebar-preference'
// 宽度常量保留在 barrel (../sidebar.tsx) 中,供 scripts/check-sidebar-width-consistency.mjs 守门脚本校验;
// 此处从 barrel 读取(与 Sidebar 形成安全的单向常量引用,常量仅在组件渲染期被读取,无模块求值期 TDZ 风险)。
import {
  SIDEBAR_WIDTH,
  SIDEBAR_MIN_WIDTH,
  SIDEBAR_MAX_WIDTH,
  SIDEBAR_COLLAPSED_WIDTH,
  SIDEBAR_WIDTH_STORAGE_KEY,
} from '../sidebar'
import { TapTarget, Loading } from '@ihui/ui-react'
import { resolveMoreExpanded, toggleSidebarMoreState } from './sidebar-more-state'

/** 侧栏宽度夹紧到几何档范围（拖拽与键盘调节共用同一判据）。 */
function clampSidebarWidth(value: number): number {
  return Math.min(SIDEBAR_MAX_WIDTH, Math.max(SIDEBAR_MIN_WIDTH, Math.round(value)))
}

/** 宽度偏好写入本地：隐私模式/配额满时静默失败，本次调节仍然生效。 */
function persistSidebarWidth(value: number): void {
  try {
    window.localStorage.setItem(SIDEBAR_WIDTH_STORAGE_KEY, String(value))
  } catch {
    // localStorage 不可用：仅不记忆，不影响本次宽度调节
  }
}

// 2026-09-13 性能重构:侧栏"与路由无关"的子组件统一包 memo。
// Sidebar 自身订阅 pathname,每次导航落地都会重渲染(这是乐观/真实 active 高亮所必需),
// 但下列子组件的 props 全部是稳定引用(布尔字面量 / 组件内 useCallback([]) 产生的共享回调),
// 与路由毫无关系 —— 不 memo 的话每次导航都会被连带重渲染:
//   - SidebarChatHistory(639 行,会话列表,侧栏最重子组件)
//   - SidebarQuickActions / SidebarUserRow / SidebarHeader
// memo 后仅在自身 props 或自身 store/context 订阅变化时才重渲染;Context 更新可穿透 memo,不会漏更新。
// R64:侧栏会话历史按需分包。折叠态(窄屏/用户折叠)完全不加载;展开态先展示与原加载态同形的骨架卡,
// 分包到位后原地替换,不产生布局跳动。会话导出/分享卡片/分组弹窗等只在历史组件内部用到的重依赖随之移出核心包。
function SidebarChatHistoryFallback() {
  const tChatHistory = useTranslations('chatHistory')
  const tAiChat = useTranslations('aiChat')
  return (
    <div
      role="region"
      data-sidebar-expanded-only
      aria-label={tChatHistory('title')}
      className="w-full rounded-lg bg-card p-1.5"
    >
      <div className="flex items-center justify-between px-1.5 pb-1 text-label font-semibold uppercase tracking-wider text-muted-foreground/70">
        <span>{tAiChat('history')}</span>
      </div>
      <div className="flex items-center gap-1.5 px-2 py-3 font-[weight:inherit] text-label text-muted-foreground">
        <Loading iconOnly size="md" className="h-3.5 w-3.5 shrink-0" />
        <span className="min-w-0 flex-1 truncate">{tChatHistory('loading')}</span>
      </div>
    </div>
  )
}

const SidebarChatHistory = dynamic<SidebarChatHistoryProps>(
  () => import('@/components/sidebar-chat-history').then((m) => m.SidebarChatHistory),
  { ssr: false, loading: () => <SidebarChatHistoryFallback /> },
)
const SidebarChatHistoryMemo = React.memo(SidebarChatHistory)
const SidebarQuickActionsMemo = React.memo(SidebarQuickActions)
const SidebarUserRowMemo = React.memo(SidebarUserRow)
const SidebarHeaderMemo = React.memo(SidebarHeader)
// 自定义栏(2026-10-16 立):props 全是稳定引用(collapsed 布尔 / 父级 useCallback /
// visibleGroups memo),memo 后不参与与路由无关的重渲染;未登录时内部直接返回 null。
const CustomNavSectionMemo = React.memo(CustomNavSection)

const Sidebar = React.memo(function Sidebar({
  id,
  mobileOpen,
  onCloseMobile,
  onOpenMobile,
  initialCollapsed = false,
}: SidebarProps) {
  // 性能优化(2026-09-04 用户授权"最快速度"):折叠状态 collapsed 从 GlobalShell 下沉到 Sidebar 内部。
  // 根因:collapsed 原先在 GlobalShell 顶层 useState,点击折叠 → setCollapsed → GlobalShell 重渲染 →
  // 整个应用(当前页面 children + AISidePanel + WebWorkPanel + 顶层 TooltipProvider)全部重渲染。
  // 下沉后折叠只触发 Sidebar 自身重渲染(这是必要的,折叠需切换导航项图标态),不牵连应用其余部分。
  // 宽度仍由 CSS 变量 --sidebar-width 驱动(下方 effect 设置),CSS 自动处理布局,无需 React 重排右列。
  // 2026-12-27 底层根治:初值不再写死 false —— 服务端(GlobalShell ← RootLayout)从 cookie 读出
  // 用户折叠偏好后作为 initialCollapsed 传入,SSR HTML 直接输出折叠态 DOM(首字节即折叠,不靠
  // 水合前 CSS 模拟展开态);无 cookie 的旧用户仍由挂载 effect 从 localStorage 迁移恢复。
  const [collapsed, setCollapsed] = React.useState(initialCollapsed)
  // 用户亲手改布局时通知跨设备同步 hook 标记「本地优先」；挂载恢复/远端应用不经过这里。
  const markLocalEditedRef = React.useRef<() => void>(() => {})
  // 拖拽中组件卸载时把最后一帧宽度直接交给同步层入队上传（不能只写 localStorage）。
  const flushLocalLayoutRef = React.useRef<
    (layout?: { width: number; collapsed: boolean }) => void
  >(() => {})
  const onToggleCollapse = React.useCallback(() => {
    markLocalEditedRef.current()
    setCollapsed((c) => !c)
  }, [])

  // 视口强制折叠(2026-09-07 修复,2026-11-29 断点收敛为 <1024):<1024px(手机+平板/窄窗口)
  // globals.css 一律强制 aside 60px 图标条,但如果 React collapsed state 仍是 false,
  // 渲染的仍是展开态 UI(任务列表卡片/分组标题/80px 长 logo),塞进 60px 条就会错位、文字竖排。
  // 现在 effectiveCollapsed 统一驱动渲染态,与 CSS 强制宽度保持一致。
  // 2026-11-29 根治:手机(<640px)不再整条隐藏(旧规则把底部动作按钮一起藏掉,表现为"一片空白"),
  // 所以媒体查询下界一并去掉 —— 一个断点(1024)决定"折叠条",不存在第三档。
  // hook SSR/首帧默认 false → SSR 输出展开态(与桌面首帧一致,避免桌面用户 60px→160px CLS 闪烁);
  // 窄视口 hydration 前由 globals.css 强制规则兜底宽度并隐藏文字 span,hydration 后本 hook
  // 一个 effect 内切到折叠态,与旧版 CSS-only 行为相比只多了 header/任务列表的折叠化,无新闪烁。
  const isNarrowViewport = useMediaQuery('(max-width: 1023px)')
  const effectiveCollapsed = collapsed || isNarrowViewport
  // 事件监听在挂载时只绑定一次，用 ref 读取当前折叠态与视口，避免闭包拿到旧值。
  const collapsedStateRef = React.useRef(collapsed)
  collapsedStateRef.current = collapsed
  const isNarrowViewportRef = React.useRef(isNarrowViewport)
  isNarrowViewportRef.current = isNarrowViewport
  // 2026-12-27 李总实报「侧边栏收回/打开按钮怎么跑到顶栏去了，难道不应该在左侧侧边栏里吗」：
  // 收回/打开按钮的唯一归属是侧边栏头部（60px 图标条内 logo 下方）。全断点（含 <640 手机）
  // 只要有 onOpenMobile 就渲染这枚按钮，窄视口点击打开现有移动抽屉；顶栏汉堡已移除，
  // 不再出现两枚重复入口（守住 2026-12-03「最上面按钮重复」的修正）。
  const canToggleCollapsed = !isNarrowViewport || Boolean(onOpenMobile)
  const handleToggleCollapse = React.useCallback(() => {
    if (isNarrowViewport) {
      onOpenMobile?.()
      return
    }
    onToggleCollapse()
  }, [isNarrowViewport, onOpenMobile, onToggleCollapse])

  // 2026-12-27 隐性状态修复：窄视口打开抽屉后把窗口拉宽到 ≥1024px，抽屉和遮罩都被
  // min-[1024px]:hidden 隐藏，但父级 mobileOpen 仍是 true —— 侧栏头部的提示气泡会一直被抑制，
  // Esc 层栈也仍占着一层。检测到宽视口立即收起抽屉，把状态与可见性对齐。
  React.useEffect(() => {
    if (mobileOpen && !isNarrowViewport) onCloseMobile?.()
  }, [mobileOpen, isNarrowViewport, onCloseMobile])

  // 预水合折叠偏好恢复结果(2026-12-27):挂载那一拍读一次 localStorage 并留痕。
  // 不能在水合兜底 effect 里事后重读 —— 紧随其后的「持久化 effect」会在挂载同拍按初始
  // state 回写 localStorage+cookie,重读会把已存折叠偏好误判成未存而提前撤兜底。
  // 真实目标值 = localStorage 显式值(有则优先) ?? SSR cookie 口径的 initialCollapsed。
  const initialCollapsedRef = React.useRef(initialCollapsed)
  const bootCollapsedRef = React.useRef<boolean | null>(null)
  // 旧 localStorage 偏好与 SSR 初值不一致时,挂载首拍先跳过持久化,防止用旧 state 覆盖偏好(下一拍追平再写)
  const pendingRestoreRef = React.useRef(false)

  // 挂载时从 localStorage 恢复折叠偏好(读写唯一出口 = @/lib/sidebar-preference,双写 localStorage+cookie)
  // 用 layout effect 在水合首帧绘制前完成恢复：既避免旧用户无 cookie 首访闪一下展开态，也让
  // useSidebarLayoutSync 的被动拉取以「恢复后的真实布局」为基线，不把恢复误判成本地修改。
  useIsoLayoutEffect(() => {
    const saved = readStoredSidebarCollapsed()
    bootCollapsedRef.current = saved ?? initialCollapsedRef.current
    if (saved !== null) {
      pendingRestoreRef.current = saved !== initialCollapsedRef.current
      setCollapsed(saved)
    }
  }, [])

  // 持久化折叠偏好(localStorage 供跨标签 storage 事件沿用 + cookie 供 SSR 首屏直接出折叠态)
  React.useEffect(() => {
    if (pendingRestoreRef.current) {
      pendingRestoreRef.current = false
      return
    }
    writeSidebarCollapsed(collapsed)
  }, [collapsed])

  // 2026-12-27 李总截图根治:预水合折叠兜底撤除。
  // layout.tsx 内联脚本在「已存/已 Cookie 折叠」时给 <html> 打 data-sidebar-prehydrate-collapsed='true',
  // globals.css 据此在 React 水合前把极少数 SSR 展开态(旧用户无 cookie 首访)按折叠条渲染
  // (展开专属文字/按钮整块隐藏、nav 默认只留首图标、触发器居中,不再溢出压住 AI 面板)。
  // 本 effect 在 React 已把真实折叠状态提交进 DOM 之后才撤掉该属性:
  // collapsed 已等于真实目标值 ⇒ 撤;目标为折叠但 state 还没恢复 ⇒ 等下一拍。
  React.useEffect(() => {
    const root = document.documentElement
    if (!root.hasAttribute('data-sidebar-prehydrate-collapsed')) return
    if (bootCollapsedRef.current === null) return
    if (collapsed === bootCollapsedRef.current || isNarrowViewport) {
      root.removeAttribute('data-sidebar-prehydrate-collapsed')
    }
  }, [collapsed, isNarrowViewport])

  // 跨标签页同步（折叠 + 宽度）统一收在下方 useSidebarLayoutSync 之后：storage 事件来自另一标签已落盘的值，
  // 同步 state 的同时要通过 adoptExternalLayout 标记已同步，避免本标签再把同一布局 PUT 回云端。

  // 程序化折叠信号(2026-12-28 李总定规):内置浏览器页面打开时侧边栏自动收回(成图标条)、
  // 关掉再自动恢复。折叠态是本组件本地 state,跨组件只能经 sidebar-preference 的广播通道请求;
  // 这里收到后只 setCollapsed,持久化仍由上面 writeSidebarCollapsed 的唯一 effect 落盘。
  React.useEffect(() => {
    const onRequest = (e: Event) => {
      const want = (e as CustomEvent<boolean>).detail
      if (typeof want !== 'boolean') return
      // 窄视口(<1024)已经由 effectiveCollapsed 强制折叠成图标条：浏览器页自动收起时
      // 不能顺手改写桌面端折叠偏好并上行云端（与拖拽/双击复位同规）。
      if (isNarrowViewportRef.current && want) return
      // 重复请求同一状态不声明本地编辑，避免无意义地丢弃在途远端布局。
      if (want === collapsedStateRef.current) return
      markLocalEditedRef.current()
      setCollapsed(want)
    }
    window.addEventListener(SIDEBAR_COLLAPSE_EVENT, onRequest)
    return () => window.removeEventListener(SIDEBAR_COLLAPSE_EVENT, onRequest)
  }, [])

  const t = useTranslations('nav')
  const tc = useTranslations('common')
  const pathname = usePathname()
  // pathname 的镜像 ref：handleBeforeNav 保持稳定引用，不会随每次导航重建导致所有分组 memo 失效
  const pathnameRef = React.useRef(pathname)
  pathnameRef.current = pathname

  // 乐观路由高亮(2026-08-05 立,2026-09-13 性能重构为 store 订阅):
  // 根因:usePathname() 在 Next.js 16 中不随点击立即更新,而是等导航完成(新页面 RSC 数据返回)后才变。
  // 这导致用户点击侧边栏菜单后,active 状态不立即变化,用户感知不到"已响应点击"。
  //
  // 2026-09-13 重构:这里**不再持有 React state**。旧实现 `setPendingHref` 会重渲染整棵
  // Sidebar(97 个导航项 + 分组 + 快捷区 + 历史列表),实测给 click→pushState 增加 82ms
  // 且与 startNav() 叠加后首帧同步长任务 94ms。
  // 现在只把目标 href 写入 store,由叶子项(NavLink / ExpandableNavItem)用布尔选择器
  // 自行订阅 —— 单次点击只有"旧激活项"和"新目标项"两个叶子重渲染,本组件零重渲染。
  const setOptimisticHref = useOptimisticNavStore((s) => s.set)
  const clearOptimisticHref = useOptimisticNavStore((s) => s.clear)

  // 导航落地后释放乐观态(任何 pathname 变化都要清,否则用户经页面内链接跳到别处时
  // 侧栏会残留旧的高亮)。pathname 变化本就会让 Sidebar 重渲染,此处不额外触发点击链成本。
  React.useEffect(() => {
    clearOptimisticHref()
  }, [pathname, clearOptimisticHref])

  // 预取策略(2026-09-04 修正:恢复生产预取,只删过度预热):
  // next 16.3.4 升级后 Turbopack 编译已快到 17~49ms,专为"对抗 3-5s 冷编译"设计的
  // dev fetch(RSC) 预热 worker 与"挂载即全量预取 184 条"已无必要,反而:
  //   · 撑大 Turbopack 缓存(曾 24~40GB 膨胀)+ 拖累 LCP
  //   · dev 预热 worker 并发抢发请求,与点击竞争带宽
  // 故移除 Sidebar 层主动预热。但**保留 Next 原生预取**——实测生产模式悬停预取后
  // 点击 314ms→143ms(prefetchRsc 缓存命中),这是"立马响应"的关键:
  //   · <Link> 默认视口预取(NavLink/ExpandableNavItem 不设 prefetch={false})
  //   · NavLink onPointerEnter/onFocus → router.prefetch(悬停按需,精准幂等)
  // dev(2026-09-12 实测+源码复核):上述预取在 dev 全部失效——app-router-utils.js 的
  // createPrefetchURL() 第 45-48 行 `if (NODE_ENV === 'development') return null`
  // 统一拦截,<Link> 视口/悬停预取与 router.prefetch 都不会发出请求(浏览器实测:
  // 悬停侧栏链接 3s 后无任何 ?_rsc= 请求)。dev 下无法用预取规避首次访问的
  // Turbopack 按需编译,只能靠"降低单路由编译量 + 预热高频路由"。
  const startNav = useNavigationStore((s) => s.start)

  // 点击导航项时立即设置乐观路由 + 触发全局进度条。
  // 2026-09-02 修复:点击当前已激活页面时直接跳过 — Next 会拒绝相同导航(pathname 不变),
  // end() 永远不会被 NavigationProgress 的 pathname 变化检测触发,pending 只能等兜底
  // 定时器(原 10s),骨架屏遮住真实内容整整 10 秒。
  const handleBeforeNav = React.useCallback(
    (href: string) => {
      if (href === pathnameRef.current) return
      setOptimisticHref(href)
      startNav()
    },
    [startNav, setOptimisticHref],
  )

  // 稳定引用 registerRef(2026-08-05 深度修复):
  // 原定义在 navContent 内部 → 每次 Sidebar 渲染创建新函数引用 →
  // 传递给 NavGroupSection(React.memo) 时引用变化导致 memo 失效,所有分组重渲染。
  // 桌面 / 移动两套导航各用一张元素表（2026-12-30 根因修复）：此前共用一张 Map，
  // 移动抽屉首次挂载后移动端节点会把桌面节点覆盖掉，当前项自动滚动拿到的其实是被隐藏的
  // 移动端节点（滚动落空）；两棵 nav 也要各自用稳定的 ref 回调，避免 memo 失效。
  const desktopItemRefs = React.useRef<Map<string, HTMLElement>>(new Map())
  const mobileItemRefs = React.useRef<Map<string, HTMLElement>>(new Map())
  const registerDesktopRef = React.useCallback<RegisterRef>((href, el) => {
    if (el) desktopItemRefs.current.set(href, el)
    else desktopItemRefs.current.delete(href)
  }, [])
  const registerMobileRef = React.useCallback<RegisterRef>((href, el) => {
    if (el) mobileItemRefs.current.set(href, el)
    else mobileItemRefs.current.delete(href)
  }, [])
  const navRef = React.useRef<HTMLElement>(null)
  const mobileNavRef = React.useRef<HTMLElement>(null)

  // 移动抽屉懒挂载(2026-09-02 P2 首屏 HTML 体积优化):
  // 原实现:移动抽屉 <aside> 常驻 DOM,仅靠 -translate-x-full 移出屏幕。
  //   SSR 阶段无媒体查询生效 → 桌面 + 移动两套完整导航同时输出,
  //   290 个内联 SVG 图标 + Tailwind class 字符串双份(~120KB 冗余)。
  // 现实现:首次打开前不挂载(SSR/首屏零移动导航开销,桌面端 ≥1024px 永不打开则永不挂载);
  //   首次打开先以 -translate-x-full 挂载,下一帧再置 mobileEntered,
  //   让 CSS transition 播放滑入动画;此后保持挂载,开合动画与旧实现一致。
  const [mobileMounted, setMobileMounted] = React.useState(false)
  const [mobileEntered, setMobileEntered] = React.useState(false)

  // 2026-12-27 移动抽屉焦点圈闭（李总「彻底根治」）：
  // 打开即把焦点移入抽屉、Tab 首尾循环不逃到顶栏/正文、关闭后还原到侧栏头部的展开按钮。
  // 传 MOBILE_MENU_OVERLAY_ID 与 Esc 层栈共用 id：抽屉内再开 Dropdown/Dialog 时自动让位。
  const desktopSidebarRef = React.useRef<HTMLElement>(null)
  const mobileDrawerRef = React.useRef<HTMLElement>(null)
  const restoreDrawerFocus = React.useCallback(
    () => desktopSidebarRef.current?.querySelector<HTMLElement>('[data-sidebar-toggle]') ?? null,
    [],
  )
  useFocusTrap(mobileDrawerRef, mobileOpen && mobileMounted, {
    overlayId: MOBILE_MENU_OVERLAY_ID,
    restoreFocus: restoreDrawerFocus,
  })

  // 挂载闩:首次打开前不挂载,首次打开后保持挂载(供后续开合动画)
  React.useEffect(() => {
    if (mobileOpen && !mobileMounted) setMobileMounted(true)
  }, [mobileOpen, mobileMounted])

  // 滑入位:挂载后经一帧再置 0,保证浏览器先绘制 -translate-x-full 帧,
  // CSS transition 才有起始值可播放滑入动画(直接同帧置 0 会闪现无动画)。
  React.useEffect(() => {
    if (!mobileOpen) {
      setMobileEntered(false) // 关闭:滑出(-translate-x-full)
      return
    }
    if (!mobileMounted) return // 等挂载帧
    const raf = requestAnimationFrame(() => setMobileEntered(true))
    return () => cancelAnimationFrame(raf)
  }, [mobileOpen, mobileMounted])

  // 桌面端展开态拖拽调整宽度(范围 = SIDEBAR_MIN_WIDTH..SIDEBAR_MAX_WIDTH,由几何档统一:
  // 默认 140、下限 120、上限 140,2026-12-31 李总收窄),localStorage 持久化。
  // 2026-07-22 修复首屏 width 闪烁(2026-08-01 修订,根治残留闪烁):
  // - layout.tsx inline script 在 React hydrate 前同步预设 :root --sidebar-width CSS 变量
  //   (读 localStorage sidebar-width,范围 sidebarMinWidth..sidebarMaxWidth,fallback = drawerWidth),
  //   首帧 aside width = 预设值。
  // - aside 元素 width 用 `var(--sidebar-width, ${SIDEBAR_WIDTH}px)` 模板插值(SSR/CSR 字节级一致;
  //   fallback 取几何档,不写字面量 —— 改档一处生效),
  //   React 不解析 CSS 变量,只比较 style 字符串,无 hydration mismatch 警告。
  // - useEffect 首次 mount 只读 localStorage 同步 sidebarWidth state,不覆盖 inline script 预设的
  //   CSS 变量(避免 160→localStorage 值的跳变);state 变化触发 effect 重新执行时才设 CSS 变量。
  // - 拖拽时 setSidebarWidth + useEffect 同步 CSS 变量保留(运行时宽度变化仍平滑过渡)。
  const [sidebarWidth, setSidebarWidth] = React.useState(SIDEBAR_WIDTH)
  const [isResizing, setIsResizing] = React.useState(false)
  // 首次云端布局落地（新设备/清缓存后恢复）不做 140→云端宽度 的 0.2s 展开动画：
  // 远端值到达时先禁用一帧宽度过渡，rAF 后再恢复；后续折叠/拖拽仍走正常 0.2s。
  const [suppressWidthTransition, setSuppressWidthTransition] = React.useState(false)
  const sidebarWidthRef = React.useRef(sidebarWidth)
  sidebarWidthRef.current = sidebarWidth
  const initialRemoteAppliedRef = React.useRef(false)
  // 系统「减少动态效果」偏好做成可订阅状态：旧实现只在渲染/effect 时静态读一次 matchMedia，
  // 用户在系统里切换偏好后已打开的页面不会跟着变，移动抽屉也仍会滑动 200ms。
  const [prefersReduced, setPrefersReduced] = React.useState(false)
  useIsoLayoutEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)')
    const sync = () => setPrefersReduced(mq.matches)
    sync()
    mq.addEventListener?.('change', sync)
    return () => mq.removeEventListener?.('change', sync)
  }, [])

  // 桌面 / 移动两个 <nav> 必须有不同 id(避免 DOM 重复 id + a11y 工具误判)。
  // 派生自父级传入的 id,SSR/CSR 完全一致,杜绝 useId 漂移导致的 hydration mismatch。
  const desktopNavId = id ? `${id}-desktop` : 'sidebar-nav-desktop'
  const mobileNavId = id ? `${id}-mobile` : 'sidebar-nav-mobile'

  // 首次 render 标志:首次 effect 只读 localStorage 同步 state,不覆盖 inline script 预设的 CSS 变量。
  // 根因:layout.tsx inline script 已在 hydrate 前预设 --sidebar-width(读 localStorage 或 fallback 160px),
  // 若首次 effect 直接用 sidebarWidth state(SIDEBAR_WIDTH=160)覆盖 CSS 变量,当 localStorage 有非 160 值时
  // 会触发"inline script 值 → state 值"跳变。首次跳过 setProperty,state 变化触发 effect 重新执行时才同步。
  const isFirstRender = React.useRef(true)

  // 同步当前实际宽度(折叠态用 60px,展开态用 sidebarWidth)到 :root 的 --sidebar-width CSS 变量,
  // 供 AISidePanel 等 fixed 定位组件通过 left: var(--sidebar-width) 紧贴 Sidebar 右侧。
  // 2026-08-01 升级:首次 mount 读 localStorage 同步 state(不设 CSS 变量),根治首屏宽度闪烁。
  // 2026-12-30 改用 useIsoLayoutEffect:--sidebar-width 是几何变量(决定 AISidePanel 等 fixed 层的
  // left 偏移),用 useEffect 会晚于浏览器绘制一帧 —— 跨 1024 断点或叠加层瞬间贴在旧宽度上。
  useIsoLayoutEffect(() => {
    if (isFirstRender.current) {
      isFirstRender.current = false
      // 首次 mount:读 localStorage 同步 sidebarWidth state。
      // CSS 变量已由 layout.tsx inline script 预设(读 localStorage sidebar-width, fallback 160px),
      // 这里不设 CSS 变量,避免覆盖 inline script 预设值;state 变化会触发 effect 重新执行。
      try {
        const saved = window.localStorage.getItem(SIDEBAR_WIDTH_STORAGE_KEY)
        const parsed = parseSidebarWidth(saved, SIDEBAR_MIN_WIDTH, SIDEBAR_MAX_WIDTH)
        const normalized = parsed ?? SIDEBAR_WIDTH
        // 本机脏值自愈：越界/带小数/空串等无法原样使用的宽度，在首帧就规范化写回，
        // 不留着每次启动都回落或四舍五入（例如 175.5 每次重算成 176，旧 260 永远残留）。
        if (saved !== null && saved !== String(normalized)) {
          persistSidebarWidth(normalized)
        }
        if (parsed !== null) {
          if (parsed !== sidebarWidth) {
            setSidebarWidth(parsed)
            return // state 变化触发 effect 重新执行,届时设 CSS 变量
          }
          // 值与当前 state 相同（例如存的就是默认宽 160）：setState 不会触发重跑，
          // 这里直接把 CSS 变量对齐到当前实际宽度，避免窄视口残留展开态变量。
          const effectiveSame = effectiveCollapsed ? SIDEBAR_COLLAPSED_WIDTH : parsed
          document.documentElement.style.setProperty('--sidebar-width', `${effectiveSame}px`)
          return
        }
      } catch {
        // localStorage 不可用
      }
      // localStorage 无有效值,设 CSS 变量 = 默认值(与 inline script fallback 一致)
      const effectiveDefault = effectiveCollapsed ? SIDEBAR_COLLAPSED_WIDTH : sidebarWidth
      document.documentElement.style.setProperty('--sidebar-width', `${effectiveDefault}px`)
      return
    }
    // 非首次:正常同步 state 到 CSS 变量(用户拖拽/折叠变化)
    const effective = effectiveCollapsed ? SIDEBAR_COLLAPSED_WIDTH : sidebarWidth
    document.documentElement.style.setProperty('--sidebar-width', `${effective}px`)
  }, [effectiveCollapsed, sidebarWidth])

  // 侧栏宽度过渡时长单一真相源：展开/折叠时为 0.2s；拖拽中、首次远端布局落地或
  // 用户偏好减少动效时为 0s。依赖 --sidebar-width 的浮层（如 file-viewer-dialog 的 left）
  // 读取同一变量做 left 过渡，折叠/展开时与侧栏 200ms 动画同步，拖拽时立即跟手不滞后。
  const sidebarMotionDisabled = isResizing || prefersReduced || suppressWidthTransition
  useIsoLayoutEffect(() => {
    const root = document.documentElement
    root.style.setProperty('--sidebar-transition-duration', sidebarMotionDisabled ? '0s' : '0.2s')
    // 拖拽途中侧栏卸载(切轻壳页等)必须还原全局过渡时长：否则变量永久停在 0s，
    // 文件预览等读取同一变量的浮层会丢失 left 过渡。
    return () => {
      root.style.setProperty('--sidebar-transition-duration', prefersReduced ? '0s' : '0.2s')
    }
  }, [sidebarMotionDisabled, prefersReduced])
  // 首次远端布局已在不带动画的一帧内落到 CSS 变量，然后恢复后续交互的 0.2s 过渡。
  useIsoLayoutEffect(() => {
    if (!suppressWidthTransition) return
    const raf = requestAnimationFrame(() => setSuppressWidthTransition(false))
    return () => cancelAnimationFrame(raf)
  }, [suppressWidthTransition])

  // 拖拽收尾清理函数存一份：拖拽中组件被卸载（切到轻壳页等）或窗口缩到窄视口（<1024）
  // 时调用，只摘 window 监听、不碰组件 state（不能在卸载清理里 setState）；
  // persist=true 用于卸载时保留已拖到的最新宽度，false 用于跨断点打断（不写偏好）。
  const resizeCleanupRef = React.useRef<((persist: boolean) => void) | null>(null)
  React.useEffect(() => {
    return () => {
      resizeCleanupRef.current?.(true)
    }
  }, [])
  // 拖拽途中窗口跨断点（任一方向）：取消进行中拖拽并还原到起拖宽度，不写宽度偏好。
  // 宽→窄：桌面栏被 CSS 锁 60px；窄→宽：移动抽屉被隐藏，都不能让不可见的拖拽继续改宽度/上云。
  React.useEffect(() => {
    resizeCleanupRef.current?.(false)
  }, [isNarrowViewport])

  // 宽度读数气泡：指针拖拽期间常显；键盘调节 / 双击复位后短暂显示 1.2 秒。
  const [widthReadoutPinned, setWidthReadoutPinned] = React.useState(false)
  const widthReadoutTimerRef = React.useRef<number | null>(null)
  const clearWidthReadoutFlash = React.useCallback(() => {
    if (widthReadoutTimerRef.current !== null) {
      window.clearTimeout(widthReadoutTimerRef.current)
      widthReadoutTimerRef.current = null
    }
    setWidthReadoutPinned(false)
  }, [])
  const flashWidthReadout = React.useCallback(() => {
    if (widthReadoutTimerRef.current !== null) window.clearTimeout(widthReadoutTimerRef.current)
    setWidthReadoutPinned(true)
    widthReadoutTimerRef.current = window.setTimeout(() => {
      widthReadoutTimerRef.current = null
      setWidthReadoutPinned(false)
    }, 1200)
  }, [])
  React.useEffect(() => {
    return () => {
      if (widthReadoutTimerRef.current !== null) window.clearTimeout(widthReadoutTimerRef.current)
    }
  }, [])
  const showWidthReadout = isResizing || widthReadoutPinned

  const handleResizeStart = React.useCallback(
    (e: React.PointerEvent<HTMLDivElement>, surface: 'desktop' | 'mobile') => {
      // 仅响应主键（触摸/笔的 button 为 0）；右键菜单不进入拖拽
      if (e.pointerType === 'mouse' && e.button !== 0) return
      // 2026-12-30 修复：窄视口（<1024）桌面侧栏被 CSS 锁成 60px 折叠条，拖拽既改不了宽度，
      // 更不能在这里翻折叠偏好 —— 旧实现对 effectiveCollapsed 调 onToggleCollapse，
      // 窄视口擦到/拖一下（含手机抽屉与手机屏右缘 8px 手柄）就会把桌面端折叠偏好静默翻转并落盘。
      if (surface === 'desktop' && isNarrowViewport) return
      e.preventDefault()
      // 桌面宽视口 + 用户折叠态：拖拽即展开（onToggleCollapse 内部自己标记本地编辑）
      if (surface === 'desktop' && collapsed) {
        onToggleCollapse()
      }
      setIsResizing(true)
      // 清掉键盘/双击复位留下的 1.2s 气泡计时，避免拖拽松手后旧计时还让气泡多挂一会儿。
      clearWidthReadoutFlash()
      const startX = e.clientX
      const startWidth = sidebarWidth
      let latest = startWidth
      let latestClientX = startX
      const activePointerId = e.pointerId
      let raf = 0
      let finished = false
      let markedLocalEdited = false
      // 只有宽度真的变了才声明「本地编辑优先」：单击拿焦点/拖到下限外等未改变布局的操作，
      // 不能白白丢弃在途的远端布局。
      const markEditedOnce = () => {
        if (markedLocalEdited) return
        markedLocalEdited = true
        markLocalEditedRef.current()
      }
      const apply = () => {
        raf = 0
        const next = clampSidebarWidth(startWidth + (latestClientX - startX))
        if (next === latest) return
        if (next !== startWidth) markEditedOnce()
        latest = next
        setSidebarWidth(next)
      }
      // 拖动期间按帧合并 setState（一帧最多一次重渲染），避免每个 pointermove 都重渲整棵 Sidebar。
      const onMove = (ev: PointerEvent) => {
        // 多指触摸时忽略非起拖手指的位移，否则第二根手指会把宽度拽到别处
        if (ev.pointerId !== activePointerId) return
        latestClientX = ev.clientX
        if (raf) return
        raf = requestAnimationFrame(apply)
      }
      // pointerup / pointercancel 共用同一收尾：触屏被系统打断（pointercancel）时
      // 也必须退出拖拽态并摘掉全局监听，不能把 isResizing 与监听器留在窗口上。
      const removeListeners = () => {
        window.removeEventListener('pointermove', onMove)
        window.removeEventListener('pointerup', finishPointer)
        window.removeEventListener('pointercancel', finishPointer)
        window.removeEventListener('blur', finish)
        resizeCleanupRef.current = null
      }
      const finish = () => {
        if (finished) return
        finished = true
        if (raf) {
          cancelAnimationFrame(raf)
          raf = 0
          // 收尾把还没合帧的最后一段位移落一次，避免松手瞬间回跳
          const last = clampSidebarWidth(startWidth + (latestClientX - startX))
          if (last !== latest) {
            latest = last
            setSidebarWidth(last)
          }
        }
        if (latest !== startWidth) {
          markEditedOnce()
          persistSidebarWidth(latest)
        }
        setIsResizing(false)
        removeListeners()
      }
      const finishPointer = (ev: PointerEvent) => {
        // 另一根手指抬起/被取消不能结束主手指的拖拽
        if (ev.pointerId !== activePointerId) return
        finish()
      }
      // 卸载 / 跨断点打断：不碰副作用；卸载时落盘已拖到的宽度，跨断点打断不写偏好
      // （窄视口下侧栏实际宽度由 CSS 锁 60px，此时落盘用户看不到结果）。
      // 跨断点时组件仍挂载：必须退出 isResizing 并收起读数气泡，否则过渡时长(0s)与气泡会一直卡在拖拽态；
      // 真正卸载(persist=true)时不能 setState。
      resizeCleanupRef.current = (persist: boolean) => {
        if (finished) return
        finished = true
        let widthToPersist = latest
        if (raf) {
          cancelAnimationFrame(raf)
          raf = 0
          if (persist) {
            // 卸载瞬间还有一帧没合入：把最后一段位移算进落盘值，避免最后一小段宽度丢失
            widthToPersist = clampSidebarWidth(startWidth + (latestClientX - startX))
            latest = widthToPersist
          }
        }
        if (persist) {
          // 没有真正拖出位移（单击手柄 / 拖回原宽）时不重复写偏好。
          if (widthToPersist !== startWidth) {
            persistSidebarWidth(widthToPersist)
            // 卸载时不能只写 localStorage：把最后一帧宽度同步交给云端队列，
            // 否则下次挂载拉到旧远端值会把这段位移覆盖掉。
            flushLocalLayoutRef.current?.({
              width: widthToPersist,
              collapsed: collapsedStateRef.current,
            })
          }
        } else {
          // 取消拖拽要真的还原：否则虽未写 localStorage，内存态仍会留在拖后宽度并在宽视口显形/被云同步上行。
          setSidebarWidth(startWidth)
          setIsResizing(false)
          clearWidthReadoutFlash()
        }
        removeListeners()
      }
      try {
        e.currentTarget.setPointerCapture?.(e.pointerId)
      } catch {
        // 指针捕获不可用（旧内核/合成事件）时仍靠 window 监听兜底
      }
      window.addEventListener('pointermove', onMove)
      window.addEventListener('pointerup', finishPointer)
      window.addEventListener('pointercancel', finishPointer)
      // 捕获不可用/窗口失焦时 pointerup 可能永远不来：blur 时按当前宽度收尾，避免拖拽态与监听器卡死。
      window.addEventListener('blur', finish)
    },
    [sidebarWidth, collapsed, isNarrowViewport, onToggleCollapse, clearWidthReadoutFlash],
  )

  // 双击手柄复位默认宽度（160）：用户拖窄/拖宽后想回默认，不必一格格挪；复位后也闪现一次读数。
  // 窄视口桌面折叠条同样忽略（与 handleResizeStart 一致，不触碰桌面端宽度偏好）。
  const handleResetWidth = React.useCallback(
    (surface: 'desktop' | 'mobile') => {
      if (surface === 'desktop' && isNarrowViewport) return
      // 已经是默认宽度时只闪读数气泡，不声明本地编辑（否则会丢弃在途远端布局/重复上行）。
      if (sidebarWidth !== SIDEBAR_WIDTH) {
        markLocalEditedRef.current()
        setSidebarWidth(SIDEBAR_WIDTH)
        persistSidebarWidth(SIDEBAR_WIDTH)
      }
      flashWidthReadout()
    },
    [isNarrowViewport, sidebarWidth, flashWidthReadout],
  )

  // 键盘可达（a11y）：宽度拖拽手柄可聚焦，← / → 逐档调节（Shift 大步长），
  // Home 回最小档（与默认宽同值）、End 到最大档；调节时短暂显示读数气泡。
  // 折叠态首次按键先展开，与指针拖拽的"拖拽即展开"语义一致。
  // allowExpand=false（窄视口折叠条 / 移动抽屉）时按键不翻折叠偏好。
  const handleSeparatorKeyDown = (
    e: React.KeyboardEvent<HTMLDivElement>,
    collapsedView: boolean,
    allowExpand = true,
  ) => {
    const isArrow = e.key === 'ArrowLeft' || e.key === 'ArrowRight'
    const isJump = e.key === 'Home' || e.key === 'End'
    if (!isArrow && !isJump) return
    e.preventDefault()
    if (collapsedView) {
      if (allowExpand) onToggleCollapse()
      return
    }
    let next: number
    if (e.key === 'Home') {
      next = SIDEBAR_MIN_WIDTH
    } else if (e.key === 'End') {
      next = SIDEBAR_MAX_WIDTH
    } else {
      const step = e.shiftKey ? 24 : 8
      next = clampSidebarWidth(sidebarWidth + (e.key === 'ArrowRight' ? step : -step))
    }
    if (next === sidebarWidth) {
      flashWidthReadout()
      return
    }
    markLocalEditedRef.current()
    setSidebarWidth(next)
    persistSidebarWidth(next)
    flashWidthReadout()
  }

  // 侧栏布局偏好跨设备同步(2026-12-30):宽度 + 折叠态随账号存服务端(/settings/sidebar-layout)。
  // 具体拉取/覆盖/防抖上传逻辑收在 useSidebarLayoutSync(带单测)；本组件只提供当前值与回写入口。
  const userId = useAuthStore((s) => s.user?.id ?? null)
  const applyRemoteSidebarLayout = React.useCallback(
    (remote: { width: number; collapsed: boolean }) => {
      // 首次云端布局落地（新设备/清缓存）直接跳到云端宽度，不播放 160→远端值展开动画；
      // 之后的跨设备更新仍保留正常 0.2s 过渡。
      if (!initialRemoteAppliedRef.current) {
        initialRemoteAppliedRef.current = true
        if (
          sidebarWidthRef.current !== remote.width ||
          collapsedStateRef.current !== remote.collapsed
        ) {
          setSuppressWidthTransition(true)
        }
      }
      setSidebarWidth(remote.width)
      setCollapsed(remote.collapsed)
      persistSidebarWidth(remote.width)
      writeSidebarCollapsed(remote.collapsed)
    },
    [],
  )
  React.useEffect(() => {
    initialRemoteAppliedRef.current = false
  }, [userId])
  const { adoptExternalLayout, markLocalEdited, flushLocalLayout } = useSidebarLayoutSync({
    userId,
    width: sidebarWidth,
    collapsed,
    minWidth: SIDEBAR_MIN_WIDTH,
    maxWidth: SIDEBAR_MAX_WIDTH,
    onApplyRemote: applyRemoteSidebarLayout,
  })
  // 事件回调在提交后才执行，用 ref 保证它们总能拿到最新 hook 标记函数（无需重绑回调）。
  markLocalEditedRef.current = markLocalEdited
  flushLocalLayoutRef.current = flushLocalLayout

  // 跨标签页同步（折叠 + 宽度）：另一标签改了折叠/宽度后本标签跟随（localStorage storage 事件），
  // 同时告知同步 hook 这是已落盘的外部值，不再重复 PUT 云端。
  React.useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      // storage.clear() 触发 key === null / newValue === null：回到默认布局，别让本标签停在旧值。
      const cleared = e.key === null || e.newValue === null
      if (e.key === SIDEBAR_WIDTH_STORAGE_KEY || e.key === null) {
        const parsed = cleared
          ? SIDEBAR_WIDTH
          : parseSidebarWidth(e.newValue, SIDEBAR_MIN_WIDTH, SIDEBAR_MAX_WIDTH)
        if (parsed !== null) {
          adoptExternalLayout({ width: parsed })
          setSidebarWidth(parsed)
        }
        if (e.key === SIDEBAR_WIDTH_STORAGE_KEY) return
      }
      if (e.key === SIDEBAR_KEY || e.key === null) {
        const parsed = cleared ? false : parseSidebarCollapsed(e.newValue)
        if (parsed !== null) {
          adoptExternalLayout({ collapsed: parsed })
          setCollapsed(parsed)
        }
      }
    }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [adoptExternalLayout])

  // adminOnly 递归过滤(2026-08-30 修复):原逻辑只过滤分组一级 items,不递归过滤 item.children,
  // adminOnly 子项挂在非 adminOnly 父项下时会对普通用户泄漏(此前仅靠 nav-data 配置约定保障)。
  // permission 过滤(2026-08-30 教师角色接入):按 RBAC 权限点放行,admin(roleId>=1)始终可见,
  // 2026-10-19 P2:判据迁至 use-nav-visibility.ts 共享实现。
  // 原先本文件的 filterByRole 是私有的,P2 新增的域入口页(/edu、/content、/trade
  // 三个 CategoryShell 落地页)要过滤同样带 permission 的 EDU_ITEMS —— 各写一份
  // 必然漂移,漏写就是权限漏洞(普通用户看到教务管理入口,点开只剩 403)。
  // 2026-10-20 第二层:同一出口现在叠加「用户自选」过滤(filterNavItemsByTier),
  // 变量名同步改为 filterNav —— 保留 filterByRole 会让读代码的人以为只过滤了角色。
  const filterNav = useNavVisibilityFilter()

  // 管理组已收敛为单入口 /admin(2026-11-16):后台动态路由改由域入口页
  // 运行期追加渲染,侧边栏不再拉取/合并,避免单入口下又平铺出 80 项。
  // 收藏解析用全量可见项(含域清单):域收敛后 /models、/learn 等不在 NAV_GROUPS,
  // 只查 visibleGroups 会让已收藏项静默消失(2026-11-16 修复)。
  const flatVisibleItems = React.useMemo(() => filterNav(FLAT_NAV_ITEMS), [filterNav])

  // 自定义功能键面板的「域内功能」候选(2026-11-16):域收敛后侧栏不再平铺这些页面,
  // 但收藏/高亮仍按全量清单解析;不提供候选源,用户就再也加不进自定义栏。
  const visibleDomainGroups = React.useMemo(
    () =>
      DOMAIN_HUB_GROUPS.map((g) => ({ ...g, items: filterNav(g.items) })).filter(
        (g) => g.items.length > 0,
      ),
    [filterNav],
  )

  const PINNED_SECONDARY_LABELS = new Set(['aiGroupLabel', 'eduGroup', 'contentGroup'])
  const visibleGroups = React.useMemo(() => {
    return NAV_GROUPS.map((g) => ({ ...g, items: filterNav(g.items) })).filter(
      (g) => g.items.length > 0,
    )
  }, [filterNav])

  const allVisibleItems = React.useMemo(
    () => flattenNavItems(visibleGroups.flatMap((g) => g.items)),
    [visibleGroups],
  )

  const activeHref = React.useMemo(() => {
    const found = allVisibleItems.find((item) => isHrefActive(item.href, pathname))
    return found?.href
  }, [allVisibleItems, pathname])

  // 2026-12-04 修(报告 P2-7):原 18 项平铺,900px 高度下必须滚动、末项只露一截。
  // 其余域入口收进「更多」。
  // 展开后 9 条全在;当前路由命中隐藏组时自动展开,正在用的入口不会被藏。
  // 分组数据面(NAV_GROUPS)不动,这里只改渲染顺序与收纳,避免动到其他消费方与快照。
  // 2026-12-23 侧栏可达性:AI 域、教育、内容三个高频域入口此前和其余域一起收在「更多」里,
  // 进 /models、/learn、/community/plaza 要先点开「更多」。现改为常驻一级,其余低频域仍收「更多」。
  // 数据面 NAV_GROUPS 不动,只调整渲染分组。
  const primaryGroups = React.useMemo(
    () =>
      visibleGroups.filter((g) => g.label === 'mainNav' || PINNED_SECONDARY_LABELS.has(g.label)),
    [visibleGroups],
  )
  const secondaryGroups = React.useMemo(
    () =>
      visibleGroups.filter((g) => g.label !== 'mainNav' && !PINNED_SECONDARY_LABELS.has(g.label)),
    [visibleGroups],
  )
  const secondaryActive = React.useMemo(
    () =>
      !!activeHref &&
      secondaryGroups.some((g) =>
        g.items.some(
          (i) => i.href === activeHref || i.children?.some((c) => c.href === activeHref),
        ),
      ),
    [secondaryGroups, activeHref],
  )
  const [moreOpen, setMoreOpen] = React.useState(false)
  // 当前路由命中「更多」分组时会自动展开；用户手动收起后记下 autoClosed，
  // 在路由变化前不再强行展开（2026-12-30 修复：此前 secondaryActive 恒压过 moreOpen，
  // 在「更多」分组页面里点开关完全没反应，还会默默改写 localStorage）。
  const [moreAutoClosed, setMoreAutoClosed] = React.useState(false)
  // 桌面 / 移动两棵 nav 的「更多」内容容器 id 按端派生（useId 只生成一次，两棵 nav 各渲染
  // 一份同名 id 会造成重复 DOM id / aria-controls 指向不明）。
  const moreGroupIdBase = React.useId()
  React.useEffect(() => {
    try {
      if (window.localStorage.getItem('sidebar-more-open') === '1') setMoreOpen(true)
    } catch {
      // localStorage 不可用(隐私模式等):保持默认收起
    }
  }, [])
  // 路由变化 → 解除「用户手动收起」的临时覆盖，新页面若是「更多」里的路由仍自动展开
  React.useEffect(() => {
    setMoreAutoClosed(false)
  }, [activeHref])
  const moreExpanded = resolveMoreExpanded({ moreOpen, moreAutoClosed }, secondaryActive)
  const toggleMore = React.useCallback(() => {
    const nextState = toggleSidebarMoreState({ moreOpen, moreAutoClosed }, secondaryActive)
    setMoreOpen(nextState.moreOpen)
    setMoreAutoClosed(nextState.moreAutoClosed)
    try {
      window.localStorage.setItem('sidebar-more-open', nextState.moreOpen ? '1' : '0')
    } catch {
      // 写不进去不影响本次展开/收起
    }
  }, [moreOpen, moreAutoClosed, secondaryActive])

  React.useEffect(() => {
    if (!activeHref) return
    // 桌面 / 移动两个 nav 选当前 visible 的那个来计算可见区域，并只用它自己的元素表。
    // 2026-12-30 修复:移动抽屉挂载后常驻 DOM(移出屏幕仍占宽度),必须结合 mobileOpen
    // 与窄视口判定可见性,否则桌面端会把激活项滚进隐藏的移动 nav。
    const isMobileVisible =
      resolveActiveNavScope({
        mobileOpen: Boolean(mobileOpen),
        isNarrowViewport,
        mobileNavWidth: mobileNavRef.current?.getBoundingClientRect().width ?? 0,
      }) === 'mobile'
    const nav = isMobileVisible ? mobileNavRef.current : navRef.current
    if (!nav) return
    const el = (isMobileVisible ? mobileItemRefs : desktopItemRefs).current.get(activeHref)
    if (!el) return
    const navRect = nav.getBoundingClientRect()
    const elRect = el.getBoundingClientRect()
    if (elRect.top < navRect.top || elRect.bottom > navRect.bottom) {
      el.scrollIntoView({
        block: 'nearest',
        behavior: prefersReduced ? 'auto' : 'smooth',
      })
    }
    // effectiveCollapsed/moreExpanded 变化会让当前项位置移动（折叠展开展开「更多」），
    // 移动抽屉开合/窄视口切换同样要按当前可见的 nav 重新定位，也要重新计算；
    // mobileMounted 首次打开时从 false→true 才挂载 mobile nav，也必须再触发一次。
  }, [
    activeHref,
    effectiveCollapsed,
    moreExpanded,
    mobileOpen,
    isNarrowViewport,
    mobileMounted,
    prefersReduced,
  ])

  // collapsedState 参数:桌面 nav 传 effectiveCollapsed(视口强制折叠 + 用户偏好);
  // 移动抽屉恒传 false(2026-09-09 修复折叠偏好泄漏:抽屉 160px+ 宽,必须展开布局。
  // 旧实现传用户偏好 collapsed,桌面折叠过的用户在手机打开抽屉会看到
  // 折叠态图标条——任务列表消失、NavLink 只剩 36px 图标、文字全部隐藏,与抽屉语义相悖)。
  const navContent = (
    navId: string,
    ref: React.Ref<HTMLElement>,
    scope: 'desktop' | 'mobile',
    collapsedState: boolean,
  ) => {
    // 两棵 nav 的元素登记表、内容容器 id 均按端隔离
    const registerRef = scope === 'desktop' ? registerDesktopRef : registerMobileRef
    const moreGroupContentId = `${moreGroupIdBase}-${scope}`
    // 折叠图标条上不渲染「更多」开关(文字无处安放),域图标直接平铺;
    // 展开态默认收起,命中隐藏组路由时自动展开(允许用户手动收起)。
    const showSecondaryGroups = collapsedState || moreExpanded
    return (
      <nav
        ref={ref}
        id={navId}
        aria-label={t('title')}
        className={cn(
          SIDEBAR_MENU_LIST_CLASS,
          // 2026-12-30 间距收口:顶部只留 4px(与列表统一 gap-1 同档),底部留 0 由 footer 自身的 pt-1 提供 4px，
          // 避免 header/列表/footer 边界叠出 8~16px 的第二套间距。
          'hover-scroll min-h-0 flex-1 overflow-x-hidden overflow-y-auto pt-1 pb-0',
          // 滚动条已完全隐藏(globals.css .hover-scroll),不占布局空间。
          // 2026-12-30 根治「折叠态有的图标居中、有的偏左」:折叠态与展开态统一对称水平内边距。
          // 旧折叠态给左内边距额外 +1px 去补「aside 的 1px 右边框」,但 aside 早已没有右边框
          // (实测 computed border-right-width=0px),那 1px 成了纯偏移。
          // 2026-12-31 折叠态收窄到 48px:36px 图标按钮左右各留 6px → 折叠态用 px-1(4px+居中 2px),
          // 展开态仍用 px-2(8px),头/中/尾三处中心始终在侧栏轴向中线上。
          collapsedState ? 'px-1' : 'px-2',
        )}
      >
        {/* 顶部快捷操作区:新建任务 / 插件市场 / 自动化任务 */}
        <SidebarQuickActionsMemo collapsed={collapsedState} onCloseMobile={onCloseMobile} />

        {/* 侧边栏任务列表卡片(展开态显示;折叠态不挂载,不拉取按需分包) */}
        {!collapsedState && (
          <SidebarChatHistoryMemo
            collapsed={false}
            onCloseMobile={scope === 'mobile' ? onCloseMobile : undefined}
          />
        )}

        {/* 2026-12-18 李总定稿侧栏顺序:自定义 → 下方菜单栏(主导航首格「全部功能」与各域入口) */}
        {/* 自定义栏(2026-10-16 立):登录态专属,未登录时组件内部返回 null */}
        <CustomNavSectionMemo
          collapsed={collapsedState}
          onCloseMobile={onCloseMobile}
          registerRef={registerRef}
          onBeforeNav={handleBeforeNav}
          groups={visibleGroups}
          allItems={flatVisibleItems}
          domainGroups={visibleDomainGroups}
        />

        {primaryGroups.map((group, gi) => (
          <NavGroupSection
            key={group.label || `group-${gi}`}
            group={group}
            collapsed={collapsedState}
            activeHref={activeHref}
            onCloseMobile={onCloseMobile}
            registerRef={registerRef}
            t={t}
            scope={scope}
            isFirst={false}
            onBeforeNav={handleBeforeNav}
          />
        ))}

        {/* 「更多」收纳行(2026-12-04,P2-7):展开态才渲染 —— 折叠图标条上文字开关
          无处安放,且 60px 条本身不承担"减少行数"的目标;那里仍平铺图标。 */}
        {!collapsedState && secondaryGroups.length > 0 && (
          <SidebarMenuItem
            type="button"
            variant="section"
            onClick={toggleMore}
            aria-expanded={showSecondaryGroups}
            aria-controls={moreGroupContentId}
            data-testid="sidebar-more-toggle"
            data-sidebar-expanded-only
          >
            <span className="min-w-0 flex-1 truncate">{t('moreGroupLabel')}</span>
            <span className="shrink-0 text-size-badge tabular-nums text-muted-foreground/60">
              {secondaryGroups.reduce((n, g) => n + g.items.length, 0)}
            </span>
            <ChevronDown
              className={cn(
                SIDEBAR_SECTION_CHEVRON_CLASS,
                'duration-(--duration-unified) ease-unified',
                showSecondaryGroups && 'rotate-180',
              )}
              aria-hidden="true"
            />
          </SidebarMenuItem>
        )}

        <div id={moreGroupContentId} className={SIDEBAR_MENU_LIST_CLASS}>
          {(collapsedState || showSecondaryGroups) &&
            secondaryGroups.map((group, gi) => (
              <NavGroupSection
                key={group.label || `secondary-${gi}`}
                group={group}
                collapsed={collapsedState}
                activeHref={activeHref}
                onCloseMobile={onCloseMobile}
                registerRef={registerRef}
                t={t}
                scope={scope}
                isFirst={false}
                onBeforeNav={handleBeforeNav}
              />
            ))}
        </div>
      </nav>
    )
  }

  /**
   * 桌面端 sidebar footer:只剩用户行(2026-09-21 迁移:语言/下载/消息/主题/设置
   * 已全部收进 SidebarUserRow 的下拉菜单,Qoder 风格)。
   * 2026-09-05 修复(历史):原 `hidden min-[1024px]:block` 在 640-1023px 区间
   * 把整组底部按钮隐藏,60px 折叠条下半部空白;现在 footer 常驻渲染。
   * 2026-11-29 根治:手机(<640px)不再整条隐藏,footer 与动作组一样常驻;
   * - <1024px 一律强制 collapsed(60px 条,用户行只显示头像);
   * - ≥1024px 跟随用户折叠偏好。
   */
  // hook SSR/首帧默认 false → SSR 输出展开态,与桌面首帧一致;
  // 2026-09-09 修复"展开时先显示竖向过一会再变回横向"(历史):
  // 新公式与上方 effectiveCollapsed 完全同源(SSR 均为 false),首帧恒展开态:
  // - 桌面(≥1024px):跟随用户折叠偏好 collapsed
  // - 窄视口(<1024px,含手机):isNarrowViewport 强制折叠(hydration 后生效)
  const footerCollapsed = collapsed || isNarrowViewport
  const desktopFooter = (
    <div className="shrink-0">
      <SidebarUserRowMemo collapsed={footerCollapsed} onCloseMobile={onCloseMobile} />
    </div>
  )

  /** 移动端 drawer footer(2026-09-09 统一):恒展开布局,不接用户折叠偏好。
   *  2026-09-21 迁移:footer 只剩用户行(工具项已收进用户菜单)。 */
  const mobileFooter = (
    <div className="shrink-0">
      <SidebarUserRowMemo collapsed={false} onCloseMobile={onCloseMobile} />
    </div>
  )

  return (
    <>
      {/* 桌面端固定侧边栏(2026-08-02 改:小尺寸也挂载,纯 CSS 控制显示 60px 图标条)
          - 始终 flex 挂载(不再 hidden min-[1024px]:flex)
          - 640px-1023px 由 CSS 媒体查询强制 60px 宽 + 隐藏文字 span,只显示图标
          - 2026-11-29 根治:手机(<640px)不再 display:none —— 那个例外会把底部动作按钮一起藏掉,
            现场就是"收回态下面一片空白"。现在 <1024px 全档统一 60px 折叠条(标题/图标态/动作组
            共用一套渲染),手机上的 AI 全屏面让开折叠条宽度(globals.css max-width:639px 那格)
          - collapsed prop 控制用户手动折叠态(持久化 localStorage),与 CSS 互不干扰
          - data-viewport-collapsed 属性供 globals.css 选择器在小尺寸下隐藏文字 span
          - 移动端抽屉保留作为完整菜单入口（打开入口 = 侧栏头部 logo 下方的收起/打开按钮） */}
      <aside
        // 2026-08-28 修复:把 GlobalShell 传入的 id 渲染到桌面 aside DOM。
        // 此前 id 只用于派生 navId,DOM 中不存在 aside#main-sidebar,
        // e2e icon-text-alignment.spec.ts 选择器命中 0 元素。
        // 移动抽屉 aside(line ~2249)不设 id,保证 DOM id 唯一,
        // 测试可用 aside#main-sidebar 精准锁定桌面侧边栏(避免 strict mode violation)。
        id={id}
        ref={desktopSidebarRef}
        aria-label={t('mainNav')}
        // 2026-12-27 抽屉打开时桌面侧栏被遮罩压住：整体 inert + 对辅助技术隐藏，
        // 键盘 Tab 与读屏不再进到遮罩后面的重复导航里。
        inert={mobileOpen}
        aria-hidden={mobileOpen || undefined}
        // 大屏指挥台(2026-10-29):桌面侧栏的稳定锚点 —— 工作台沉浸模式由
        // html[data-workbench-immersive] 选中它整体隐藏,不靠层级/类名巧合。
        data-main-sidebar=""
        data-viewport-collapsed="true"
        className={cn(
          // z-sticky(990) < z-modal(2000):登录弹窗等遮罩必须能盖住侧边栏,
          // (2026-09-18 根因修复:原 z-popover=2001 > z-modal=2000,遮罩压不住侧栏,
          //  侧栏以全亮度浮在暗化页面之上,表现为"登录框弹出侧栏高亮";
          //  对齐 ai-side-panel/agent-task-progress-pane 的既有 z-sticky 做法。
          //  侧栏内 Tooltip/PortalPanel 均 Portal 到 body 自带 z-popover,不依赖本层。)
          'relative h-screen shrink-0 flex-col overflow-visible bg-background flex z-sticky',
          // 折叠态宽度不再配 `w-[60px]` 类:宽度只留 inline style 一处来源
          // ({ width: SIDEBAR_COLLAPSED_WIDTH },值来自几何档 sidebarCollapsedWidth)。
          // 类名里再写一份 60px 就是第二份真相,且 Tailwind JIT 认不出模板插值 ⇒ 改档必漏。
        )}
        // 2026-07-22 修复首屏 width 闪烁:
        // width 改为 `var(--sidebar-width, ${SIDEBAR_WIDTH}px)` 模板插值引用 CSS 变量。
        // - SSR/CSR 字节级一致(同一字符串),无 hydration mismatch 警告
        // - 实际渲染 width = layout.tsx inline script 预设的 --sidebar-width 值
        // - 折叠态直接 SIDEBAR_COLLAPSED_WIDTH inline 覆盖 CSS 变量(避免与 var() 计算冲突)
        // - 2026-11-07:fallback 直接取 SIDEBAR_WIDTH(几何档),不再写字面量 160px
        // - 2026-09-07:effectiveCollapsed 含平板视口强制折叠
        //   (与 globals.css 平板区间的 var(--sidebar-collapsed-width) 一致)
        // - 2026-12-30:展开/折叠两分支统一走同一份内联 transition(缓动/时长同一真相源),
        //   折叠分支不再靠 className 里的宽度过渡类兜(两套缓动不同步)。
        style={{
          width: effectiveCollapsed
            ? SIDEBAR_COLLAPSED_WIDTH
            : `var(--sidebar-width, ${SIDEBAR_WIDTH}px)`,
          transition: sidebarMotionDisabled ? 'none' : 'width 0.2s cubic-bezier(0.4,0,0.2,1)',
        }}
      >
        <SidebarHeaderMemo
          variant="desktop"
          collapsed={effectiveCollapsed}
          // 完整头部需 80 logo + 4 间距 + 36 按钮 + 16 左右内边距 = 136px；140 档下差 4px 处切紧凑槽。
          narrow={!effectiveCollapsed && sidebarWidth < SIDEBAR_MAX_WIDTH - 4}
          onToggleCollapse={handleToggleCollapse}
          // 全断点（含手机 <640）统一在侧栏头部渲染收回/打开按钮；窄视口点击打开抽屉。
          canToggle={canToggleCollapsed}
          // 2026-12-27 抽屉打开后按钮被抽屉盖住：抑制「展开」提示气泡，禁止气泡悬浮压在抽屉内容上。
          suppressToggleTooltip={mobileOpen}
        />
        {/* relative 包裹层:ScrollEdgeFades 的绝对定位淡出锚定在菜单滚动视口的上/下边缘,
            不随内容滚动;nav 自身 overflow-y-auto 承担滚动。 */}
        <div className="relative flex min-h-0 flex-1 flex-col">
          {navContent(desktopNavId, navRef, 'desktop', effectiveCollapsed)}
          <ScrollEdgeFades scrollRef={navRef} />
        </div>
        {desktopFooter}
        {/* 右侧拖拽手柄:仅宽视口（≥1024）桌面展开/折叠态显示。
            窄视口（<1024）桌面侧栏被 CSS 锁成 60px 图标条，拖拽/键盘都已禁用；
            此时若仍渲染手柄，会留下一个无操作却可 Tab 聚焦的 separator，还会用 12px
            透明命中区挡住右缘（约 6px）下方原本可点的正文内容 ⇒ 直接不挂载。
            外层 w-3(12px)为透明命中区,right-[-6px] 让命中区居中跨越 aside 右边缘(左右各 6px)。
            内层 w-0.5(0.5px)可见细线,left-[calc(50%-0.25px)] -translate-x-1/2 让线居中在命中区中心,正好与 aside 右边缘重合。
            0.5px 线在 2x DPR 高分屏渲染为 1 物理像素,更纤细精致;子像素 calc 避免 1px 线在奇数像素容器中模糊。
            默认 opacity:0 完全隐藏,仅 hover 或拖拽时显现渐变色。
            2026-12-30 命中区 8px→12px 更好抓;双击复位默认宽;拖动中在手柄右侧显示当前宽度读数气泡。 */}
        {!isNarrowViewport && (
          <TapTarget asChild><div
            data-sidebar-desktop-handle=""
            data-sidebar-resize-handle=""
            onPointerDown={(e) => handleResizeStart(e, 'desktop')}
            onDoubleClick={(e) => {
              e.preventDefault()
              handleResetWidth('desktop')
            }}
            className="group absolute right-[-6px] top-0 bottom-0 z-20 w-3 cursor-col-resize touch-none select-none"
          >
            <div
              role="separator"
              aria-orientation="vertical"
              aria-label={tc('resize')}
              // 折叠态实际值是 60（< 展开态下限 160），valmin 必须跟着切，否则 valuenow<valuemin 是非法 ARIA
              aria-valuemin={effectiveCollapsed ? SIDEBAR_COLLAPSED_WIDTH : SIDEBAR_MIN_WIDTH}
              aria-valuemax={SIDEBAR_MAX_WIDTH}
              aria-valuenow={effectiveCollapsed ? SIDEBAR_COLLAPSED_WIDTH : sidebarWidth}
              aria-valuetext={`${effectiveCollapsed ? SIDEBAR_COLLAPSED_WIDTH : sidebarWidth}px`}
              tabIndex={0}
              onKeyDown={(e) => handleSeparatorKeyDown(e, effectiveCollapsed, !isNarrowViewport)}
              className={cn(
                'absolute left-[calc(50%-0.25px)] top-0 bottom-0 w-0.5 -translate-x-1/2 resize-handle-line',
                isResizing && 'is-resizing',
              )}
            />
            {showWidthReadout && (
              <span
                aria-hidden="true"
                data-sidebar-width-readout=""
                className="pointer-events-none absolute left-full top-1/2 z-30 ml-2 -translate-y-1/2 whitespace-nowrap rounded-md ui-chip border border-line-divider bg-card px-1.5 py-0.5 text-size-badge tabular-nums text-foreground shadow-elevation-md"
              >
                {effectiveCollapsed ? SIDEBAR_COLLAPSED_WIDTH : sidebarWidth}px
              </span>
            )}
          </div></TapTarget>
        )}
      </aside>

      {/* 移动端抽屉遮罩 */}
      {mobileOpen && (
        <TapTarget asChild><div
          className="fixed inset-0 z-modal bg-black/50 min-[1024px]:hidden"
          onClick={onCloseMobile}
          aria-hidden="true"
        /></TapTarget>
      )}

      {/* 移动端抽屉 — 2026-07-31 第十五次微调(用户反馈"侧边栏太宽,要跟 web 设定尺寸一样,可以拉伸"):
          - 宽度从 min(85vw, 320px) 改为复用 desktop 共享的 sidebarWidth state (默认 160px = SIDEBAR_WIDTH,
            跟 web 桌面端默认宽度字节级一致),范围 160-220px = SIDEBAR_MIN_WIDTH-SIDEBAR_MAX_WIDTH
          - 复用 desktop handleResizeStart(pointermove/pointerup 兼容触屏,无需额外 touch 事件)
          - 加 resize 手柄(结构跟 desktop 一致:外层 w-2 命中区 + 内层 w-0.5 可见细线)
          - 跟 desktop aside 共享 sidebarWidth state + localStorage 持久化
            (用户在任一端拖过宽度,另一端下次打开自动同步)
          - 仍走 transition-transform 200ms 从左滑出,resize 时 width 200ms 平滑过渡
          - 2026-09-02 P2 优化:mobileMounted 懒挂载(见上),SSR/首屏不含移动导航副本 */}
      {mobileMounted && (
        <aside
          ref={mobileDrawerRef}
          // 2026-12-27 隐性可访问性修复：抽屉首次打开后关闭仍留在 DOM 里（-translate-x-full 移出屏幕），
          // 旧写法永远挂着 role="dialog" aria-modal="true"，里面的链接/按钮也一直可被 Tab 聚焦。
          // 关闭态整体 inert + aria-hidden，并摘掉对话框语义；打开态才恢复 dialog/aria-modal。
          inert={!mobileOpen}
          aria-hidden={!mobileOpen || undefined}
          aria-modal={mobileOpen ? true : undefined}
          aria-label={t('mainNav')}
          role={mobileOpen ? 'dialog' : undefined}
          tabIndex={-1}
          className={cn(
            // 2026-07-31 第十七次微调(用户反馈"底部语言/通知/登录按钮没显示在侧边栏底部"):
            // 改 overflow-y-auto → overflow-hidden,让 nav 自己处理 overflow-y-auto
            // 之前 aside 整体 overflow-y-auto,内容超长时 footer 被推下屏幕外不可见
            // 现在 footer (shrink-0) 固定在底部,nav (flex-1 overflow-y-auto) 独立滚动
            // 2026-12-30 修复：裁剪下放到内层内容容器，aside 自身不再 overflow-hidden，
            // 否则右侧 12px 拖拽手柄越出抽屉的 6px 会被裁掉，实际只剩抽屉内 6px 命中区。
            'fixed inset-y-0 left-0 z-modal flex flex-col bg-background shadow-elevation-xl transition-transform duration-200 ease-out outline-none min-[1024px]:hidden',
            mobileEntered ? 'translate-x-0' : '-translate-x-full',
          )}
          style={{
            width: sidebarWidth,
            transition: sidebarMotionDisabled
              ? 'none'
              : 'width 0.2s cubic-bezier(0.4,0,0.2,1), transform 0.2s ease-out',
          }}
        >
          <div
            data-sidebar-mobile-drawer-content=""
            className="flex min-h-0 flex-1 flex-col overflow-hidden"
          >
            {/* collapsed 恒 false(2026-09-09 统一):抽屉 160px+ 宽恒展开布局,
                不接用户桌面折叠偏好;header mobile 分支本身忽略该值,此处显式传 false 保持语义一致 */}
            <SidebarHeaderMemo variant="mobile" collapsed={false} onCloseMobile={onCloseMobile} />
            {/* 同桌面:relative 包裹层 + 滚动淡出(移动抽屉菜单同样需要上下边缘无硬切) */}
            <div className="relative flex min-h-0 flex-1 flex-col">
              {navContent(mobileNavId, mobileNavRef, 'mobile', false)}
              <ScrollEdgeFades scrollRef={mobileNavRef} />
            </div>
            {mobileFooter}
          </div>
          {/* 移动端拖拽手柄(2026-07-31 第十五次新增):复用 desktop 同款结构
            - onPointerDown 兼容鼠标 + 触屏,无需额外 touch event listener
            - 命中区 w-3 (12px),right-[-6px] 跨越 aside 右边缘(2026-12-30 与桌面端一起加宽)
            - 内层 w-0.5 可见细线,默认 opacity:0,hover/拖拽时显渐变色
            - 范围自动跟随 SIDEBAR_MIN_WIDTH-SIDEBAR_MAX_WIDTH(即几何档 drawerWidth..sidebarMaxWidth),跟 web 统一
            - 双击复位默认宽 + 拖动中宽度读数气泡,与桌面端同一套微交互 */}
          <TapTarget asChild><div
            data-sidebar-resize-handle=""
            onPointerDown={(e) => handleResizeStart(e, 'mobile')}
            onDoubleClick={(e) => {
              e.preventDefault()
              handleResetWidth('mobile')
            }}
            className="group absolute right-[-6px] top-0 bottom-0 z-20 w-3 cursor-col-resize touch-none select-none"
          >
            <div
              role="separator"
              aria-orientation="vertical"
              aria-label={tc('resize')}
              aria-valuemin={SIDEBAR_MIN_WIDTH}
              aria-valuemax={SIDEBAR_MAX_WIDTH}
              aria-valuenow={sidebarWidth}
              aria-valuetext={`${sidebarWidth}px`}
              tabIndex={0}
              onKeyDown={(e) => handleSeparatorKeyDown(e, false, false)}
              className={cn(
                'absolute left-[calc(50%-0.25px)] top-0 bottom-0 w-0.5 -translate-x-1/2 resize-handle-line',
                isResizing && 'is-resizing',
              )}
            />
            {showWidthReadout && (
              <span
                aria-hidden="true"
                data-sidebar-width-readout=""
                // 移动抽屉本身 overflow-hidden：气泡必须朝抽屉内侧（右缘往左）摆，
                // 放 left-full 会被抽屉裁掉，用户看不到读数。
                className="pointer-events-none absolute right-full top-1/2 z-30 mr-2 -translate-y-1/2 whitespace-nowrap rounded-md ui-chip border border-line-divider bg-card px-1.5 py-0.5 text-size-badge tabular-nums text-foreground shadow-elevation-md"
              >
                {sidebarWidth}px
              </span>
            )}
          </div></TapTarget>
        </aside>
      )}
    </>
  )
})

Sidebar.displayName = 'Sidebar'

export { Sidebar }
export default Sidebar
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
