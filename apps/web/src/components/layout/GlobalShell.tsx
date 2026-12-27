// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toUserFriendlyMessage } from '@ihui/shared/utils/error-messages'
import * as React from 'react'
import { PanelLeftOpen, X } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { usePathname } from 'next/navigation'
import dynamic from 'next/dynamic'
import { cn } from '@/lib/utils'
import { isTopOverlay, popOverlay, pushOverlay } from '@/lib/overlay-stack'
import { SIDEBAR_WIDTH, Sidebar } from '@/components/sidebar'
import { Skeleton } from '@/components/ui/skeleton'
import { TooltipProvider } from '@/components/feedback/Tooltip'
// 2026-09-30 用户强制要求(0ms 在场):AISidePanel 回归静态 import(见下方大段注释的 2026-09-30 修订)
import { AISidePanel as AISidePanelImpl } from '@/components/ai/ai-side-panel'
import { AIQuestionAutoOpen } from '@/components/ai/ai-question-auto-open'
// 移动端实时语音常驻入口(2026-12-03):桌面输入框整片挂在 ai-panel-root(hidden min-[640px]:block),
// 手机宽度下连按钮一起被 display:none,必须挂在面板树之外才有得点。
import { MobileVoiceFab } from '@/components/chat/mobile-voice-fab'

/** 层栈 id(见 @/lib/overlay-stack):移动端菜单的 Esc 只在栈顶时被消费 */
const MOBILE_MENU_OVERLAY_ID = 'global-shell-mobile-menu'

type IdleCallbackWindow = Window & {
  requestIdleCallback?: (cb: () => void, opts?: { timeout?: number }) => number
  cancelIdleCallback?: (id: number) => void
}

/**
 * [AI-ENTRY-EXEMPT] AI 协作路径刻意豁免的路由（单一真相源）
 *
 * 这些路径刻意不渲染 Sidebar / AISidePanel：
 *   - /login：嵌入式扫码面板要被 iframe 直接加载，整页导航会盖住二维码（2026-08-04 实报）；
 *   - /browser-pip：原生画中画监看窗，只放页面自身内容。
 *   - /company-float（2026-12-13）：RN 公司 Tab 与桌面悬浮窗的纯内容页。它要的是
 *     「只要公司内容、不要站点壳」—— 套上左侧二十多个后台菜单 + 480px AI 对话面板，
 *     在手机浏览器里就是双重导航（RN 自己的胶囊底栏 + Web 侧栏），版式也按桌面算。
 *     页面本身由 (float) 路由组承载，壳在这一层剥掉才是真正的嵌入版。
 * 守门 scripts/check-ai-entry-coverage.mjs 直接解析本块，不得在别处再抄一份白名单。
 */
const AI_ENTRY_EXEMPT_PATHS = ['/login', '/browser-pip', '/company-float'] as const

/**
 * 轻壳路由(2026-12-11 立,机主反馈「界面这么复杂啊 用户都看懵了」)
 *
 * 与上面的 [AI-ENTRY-EXEMPT] 区别:豁免 = 整页裸渲染(连顶栏都不要,给 iframe/画中画用);
 * 轻壳 = **保留顶栏**(返回键、窗口控制、主题)但**不渲染左侧全站导航与 AI 对话面板**。
 *
 * 命中路径的页面是「单任务工具页」:用户只办一件事(拍照批改作业),左侧二十多个
 * 后台菜单 + 占 480px 的 AI 对话面板只会把人淹没。页面自己带返回键(BackButton),
 * 不需要侧栏导航;页面内的 AiInputBar 就是 AI 入口,不需要再开对话面板。
 */
const LIGHT_SHELL_PATHS = ['/edu-ai/marking'] as const
// R65 首屏减负:以下均为交互后才有感知的浮层/埋点/更新提示,改为按需分包并按时机挂载,
// 不再把它们的代码与初始化逻辑塞进每页首屏核心包(样式/行为保持不变)。
const AppVersionGatePrompt = dynamic(
  () => import('@/components/common/AppVersionGatePrompt').then((m) => m.AppVersionGatePrompt),
  { ssr: false, loading: () => null },
)
const PWAUpdatePrompt = dynamic(
  () => import('@/components/common/PWAUpdatePrompt').then((m) => m.PWAUpdatePrompt),
  { ssr: false, loading: () => null },
)
const PWAInstallPrompt = dynamic(
  () => import('@/components/common/PWAInstallPrompt').then((m) => m.PWAInstallPrompt),
  { ssr: false, loading: () => null },
)
const PwaUpdateWatcher = dynamic(
  () => import('@/components/common/PwaUpdateWatcher').then((m) => m.PwaUpdateWatcher),
  { ssr: false, loading: () => null },
)
const UpdatePrompt = dynamic(
  () => import('@/components/common/UpdatePrompt').then((m) => m.UpdatePrompt),
  { ssr: false, loading: () => null },
)
const VisitTracker = dynamic(
  () => import('@/components/common/VisitTracker').then((m) => m.VisitTracker),
  { ssr: false, loading: () => null },
)
const AnalyticsCapture = dynamic(
  () => import('@/components/common/AnalyticsCapture').then((m) => m.AnalyticsCapture),
  { ssr: false, loading: () => null },
)
import { NavigationProgress } from '@/components/common/NavigationProgress'
const WorkspacePermissionRequestDialog = dynamic(
  () =>
    import('@/components/workspace/workspace-permission-request-dialog').then(
      (m) => m.WorkspacePermissionRequestDialog,
    ),
  { ssr: false, loading: () => null },
)
import { GlobalTopBar } from '@/components/layout/GlobalTopBar'
import { FLOATING_BANNER_ANCHOR_STYLE } from '@/components/layout/FloatingBanner'
import { TopBarBackAutoRegister } from '@/components/layout/TopBarBackAutoRegister'
import { isTauri } from '@/lib/tauri-bridge'
import { Button } from '@ihui/ui-react'
import { TOPBAR_BTN_BASE, TOPBAR_BTN_W9 } from '@/lib/nav-styles'
import { useAiPanelStore } from '@/stores/ai-panel'
import { useChatStore } from '@/stores/chat'
import { useWorkPanelStore } from '@/stores/work-panel'
// 共享屏「问 AI」全局打开器桥(2026-12-08):web 端注册一次,packages/app 的空态/错误态
// 自动获得出口(点了打开右侧 AI 面板并把上下文预填进输入框,不自动发送)。
import { registerAiAskOpener } from '@ihui/shared/utils/ai-ask-bridge'
import { getPanelBucket, readViewportWidth } from '@/lib/ai-panel-bucket'
import { useAutoAiPip } from '@/hooks/use-auto-ai-pip'
import { useAuthStore } from '@/stores/auth'
import { NavLoadingOverlay } from '@/components/common/NavLoadingOverlay'
import { useNativeShortcuts } from '@/hooks/use-native-shortcuts'
import { dispatchMenuAction } from '@/lib/menu-actions'
import { startAutoRefresh } from '@/lib/tokenUtils'

/**
 * 2026-09-12 路由切换提速改造(刀 A:重依赖懒加载 + 客户端分包)
 *
 * 问题:GlobalShell 挂在根 layout.tsx 上,被全部路由组共享。此前静态 import
 * AISidePanel / WebWorkPanel,使**每个路由**的编译图都被迫包含整条重依赖链:
 *   AISidePanel → chat 全套(message-list / message-input)→ markdown 栈(katex/mermaid/shiki)
 *              → ai-terminal-dock(@xterm)→ brand-icon → @lobehub/icons
 *   WebWorkPanel → @ihui/ui-react WorkPanel / WebViewFrame → cdp-browser-view
 * 后果:dev(Turbopack 按需编译)下每个路由冷编译 ~3s、缓存增量 ~150MB/路由。
 *
 * 方案:改为 next/dynamic({ ssr: false }) 懒加载,把这两块从路由初始编译图中摘出,
 * 改为按需拉取的独立客户端分包。
 * - ssr: false 对两者无视觉副作用:
 *   · AISidePanel 外层已有 React.Suspense + 等宽占位 fallback(见下方 width: var(--ai-panel-width)),
 *     SSR/首帧渲染占位,客户端分包到位后原地替换,宽度一致 → 无 CLS
 *   · WebWorkPanel 内部 `if (!mounted || !open) return null`(web-work-panel.tsx:230),
 *     SSR 下 mounted=false 本就渲染 null → ssr:false 行为完全一致
 * - 两个模块均为**具名导出**,故需 .then(m => m.Xxx) 取具名成员
 *
 * 2026-09-30 修订(用户强制要求「面板 0ms 在场,不允许任何空白/骨架过渡」):
 * - AISidePanel 回归**静态 import**:App Router 下客户端组件自动 SSR,
 *   面板真实 HTML 随文档到达 = 首帧即面板,hydration 后立即可交互。
 *   接受的代价:① 每路由编译图重新含面板链(dev 冷编译回升,暖缓存后无感);
 *   ② 初始 JS 变大 —— 但面板此前每页 dynamic 加载也必然拉取该分包,总量不变;
 *   ③ 服务端每请求渲染面板空态(轻,空态无消息流)。
 *   width/activeWorkspace 持久化值与 SSR 默认值(480/null)的差异由客户端 hydration
 *   就地纠正(面板全程可见,仅宽度/标题一帧内校正);open 由 store merge 恒 true,两端一致。
 * - WebWorkPanel 维持 ssr:false(内部 mounted 门渲染 null,SSR 与之等价,无用户可见差异)。
 * - AiPanelPlaceholder 保留:作为占位组件契约/测试取样对象;AISidePanel 不再由
 *   React.Suspense 包裹(2026-12-20 首屏直出,避免外层边界把整块面板推进 hidden 流式分块)。
 *
 * 2026-09-13 性能重构:外层包 React.memo。两者都**不接收任何 props**,其自身的
 * 开关/宽度/浮窗状态全部由内部 zustand 订阅获得 —— memo 后 GlobalShell 因导航
 * 落地(children 变化)而重渲染时,这两个重组件**直接跳过**:
 *   - AISidePanel 拖着 chat 全套 + markdown 栈(katex/mermaid/shiki),是全站最重组件;
 *   - WebWorkPanel 拖着 @ihui/ui-react WorkPanel / WebViewFrame → cdp-browser-view。
 * 实测(memo 化前):每次导航提交阶段出现 2~6 个 50~98ms 长任务,中位合计 420ms。
 * Context 订阅可穿透 memo,因此不会漏更新;仅屏蔽"父组件重渲染导致的连带重渲染"。
 */
// 2026-09-13 性能重构:GlobalTopBar 包 memo。其唯一入参 mobileMenu 已提取为 useMemo 稳定引用,
// 因此导航落地(GlobalShell 因 children 变化重渲染)时 GlobalTopBar 整体跳过 —— 顶栏不再被
// 每次路由切换连带重渲染。它自身依赖的返回键 store / 状态订阅不受影响(Context 与内部订阅可穿透 memo)。
const GlobalTopBarMemo = React.memo(GlobalTopBar)

// 2026-09-14 CLS 根治记录(历史,当时 AISidePanel 走 next/dynamic):
// next/dynamic({ ssr:false }) 内部自带 Suspense 边界(fallback = loading ?? null),组件挂起
// 被**内层**边界接住 —— 外层 React.Suspense 的等宽占位 fallback 从未渲染过
// (实测 t+800ms 面板挂载把 work-area 从 x=160 推到 x=466,一次性 CLS 0.21,
// web-vitals.spec.ts 实锤)。故当时把等宽占位挂到 dynamic 的 loading 插槽。
// 2026-09-30 起 AISidePanel 改回静态 import(见上方修订),不再有内层边界;
// 2026-12-20 起外层 React.Suspense 也已移除(首屏面板必须直接内联,不能进 hidden 流式分块)。
// 本组件保留为占位几何契约与测试取样对象,不再挂在 AISidePanel 外层。
// 占位几何与真实容器对齐:width 引用 layout.tsx inline script 预设的 --ai-panel-width
// (读 localStorage ihui-ai-panel state.width,范围 400-720,fallback 400;2026-12-22 定档)。
/**
 * AI 面板加载占位(2026-09-30 升级为骨架屏 · 现保留为几何契约/测试取样对象)
 *
 * 历史:此组件曾是 next/dynamic 的 loading 插槽 —— 首帧渲染到分包到位才被替换,
 * 空白 div 让用户体感"右侧一块空白,过一会突然冒出面板",故升级为同构骨架屏。
 * 现状:AISidePanel 静态 import 且不再由 Suspense 包裹,真实 HTML 随文档直接到达;
 * 本组件仅保留几何契约与骨架屏测试取样(防未来再次引入占位时几何漂移导致 CLS)。
 *
 * 几何约束(改动前必读,破一条就回归历史 bug):
 * - width: var(--ai-panel-width) —— 与真实容器同一变量,挂载时不跳变
 * - hidden + min-[640px]:block  —— <640px 不占 flex 空间(老 bug:占位把 work-area 推出视口)
 * - shrink-0 / mr-1.5 / py-2 / h-full —— 与真实容器 class 逐项对齐(mr-1.5 对应 --ai-panel-occupy = width+6)
 * - aria-hidden —— 骨架不得被读屏/a11y 断言命中
 */
export const AiPanelPlaceholder = () => (
  <div
    aria-hidden
    // 2026-11-11:与 docked 面板共用同一条显隐规则(640–1279px 收起,
    // 该区间按 lib/ai-panel-bucket 一律走浮窗,停靠列不存在)。
    // 两者必须同步,否则面板藏了而占位仍占 --ai-panel-width,右侧留一条空列 —— 正是要治的病。
    // 属性静态常驻、显隐交给 globals.css 的 media query,首帧即正确,无 hydration CLS。
    data-viewport-tablet-collapsed="true"
    className="relative hidden h-full shrink-0 mr-1.5 py-2 min-[640px]:block"
    style={{ width: 'var(--ai-panel-width, 400px)' }}
  >
    {/* 骨架同构(2026-09-30):header 条 + 消息流 + 输入区,版式对齐真实面板。
        只做视觉示意、不承担几何 —— 外层几何 class/宽度一字不能动(见上方 CLS 注释),
        动了就是历史 0.21 CLS bug 复发。防回潮:global-shell-ai-panel-skeleton.test.tsx
        (S1 几何 / S2 ≥5 骨架块带底色 / S3 非空节点)+ check-ai-panel-mount-guards.mjs R1。 */}
    <div className="flex h-full min-h-0 flex-col gap-2 rounded-xl bg-background p-3">
      {/* header:图标 + 标题 + 操作按钮组 */}
      <div className="flex items-center gap-2">
        <Skeleton className="h-7 w-7 rounded-md" />
        <Skeleton className="h-4 w-24" />
        <div className="flex-1" />
        <Skeleton className="h-7 w-7 rounded-md" />
        <Skeleton className="h-7 w-7 rounded-md" />
        <Skeleton className="h-7 w-7 rounded-md" />
      </div>
      {/* 消息流:交替左右的消息块 */}
      <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-hidden pt-1">
        <div className="flex flex-col gap-1.5">
          <Skeleton className="h-3 w-3/4" />
          <Skeleton className="h-3 w-2/3" />
        </div>
        <div className="flex flex-col items-end gap-1.5">
          <Skeleton className="h-3 w-2/3" />
          <Skeleton className="h-3 w-1/2" />
        </div>
        <div className="flex flex-col gap-1.5">
          <Skeleton className="h-3 w-5/6" />
          <Skeleton className="h-3 w-1/3" />
        </div>
      </div>
      {/* 输入区 */}
      <Skeleton className="h-14 w-full rounded-lg" />
    </div>
  </div>
)

const AISidePanel = React.memo(AISidePanelImpl)
const WebWorkPanel = React.memo(
  dynamic(() => import('@/components/work-panel/web-work-panel').then((m) => m.WebWorkPanel), {
    ssr: false,
  }),
)

/**
 * GlobalShell — 真正的全局外壳(2026-07-19 立)
 *
 * 设计目的:
 * - 把左侧 Sidebar 与右侧 AISidePanel 提升到根 layout.tsx 层级,
 *   让所有路由组((main) / (marketing) / (auth) / sso / h5 / forbidden 等)
 *   共享同一套全局组件,符合用户"本项目所有内容都应包含在工作区"的全局设定。
 * - 取代原先只在 (main) 路由组挂载 MainShell 的做法。
 *
 * 结构:
 *   <div flex h-screen overflow-hidden>
 *     <Sidebar />                       ← 桌面端固定侧边栏(相对定位,flex 流)
 *     <div id="work-area-portal-root"   ← 内容区,作为 Sidebar 搜索弹层的 portal 目标
 *         relative flex-1 flex-col overflow-hidden>
 *       <Button mobile menu />          ← 移动端浮动菜单按钮(min-[1024px]:hidden)
 *       {children}                      ← 各路由组 layout 内容填充此处
 *     </div>
 *   </div>
 *   <AISidePanel />                     ← fixed 定位,紧贴 Sidebar 右侧
 *   <PWA prompts />                     ← fixed 定位,右下角
 *
 * 与 MainShell 的分工:
 * - GlobalShell:负责全局骨架(Sidebar + 内容槽 + AISidePanel + PWA),所有路由共享
 * - MainShell:仅负责 (main) 路由组的工作区面板样式(圆角卡片 + padding + TagsView)
 *   现已精简,不再渲染 Sidebar/AISidePanel,避免与 GlobalShell 重复挂载
 *
 * sidebar-collapsed 状态同步(2026-09-04 下沉到 Sidebar 内部):
 * - collapsed 状态原在 GlobalShell,现下沉到 Sidebar 内部(性能优化:折叠只重渲染 Sidebar,
 *   不牵连 GlobalShell 的 children/AISidePanel/WebWorkPanel)
 * - localStorage 持久化 + storage 事件跨标签页同步均由 Sidebar 内部管理
 * - 折叠/展开/拖拽宽度通过 :root --sidebar-width CSS 变量传递给 AISidePanel
 *   (见 sidebar.tsx 的 useEffect)
 */
export function GlobalShell({
  children,
  initialSidebarCollapsed = false,
}: {
  children: React.ReactNode
  /** 2026-12-27:RootLayout 从 cookie 读出的首屏折叠偏好,透传给 Sidebar 作为 useState 初值,SSR 直接输出折叠态。 */
  initialSidebarCollapsed?: boolean
}) {
  const pathname = usePathname()
  // 轻壳路由(见 LIGHT_SHELL_PATHS 注释):单任务工具页不要全站导航与 AI 对话面板。
  const isLightShell = (LIGHT_SHELL_PATHS as readonly string[]).includes(pathname)
  // 2026-11-28 用户定档:总管不再是独立整页,改为常驻 AI 面板 + 右侧工作区的一种内容形态。
  // 因此这里不再为 `/master` 隐藏 Sidebar / AISidePanel / GlobalTopBar ——
  // 工作台、智能体、待你确认,都用现有骨架展示。
  const [mobileOpen, setMobileOpen] = React.useState(false)
  const t = useTranslations('a11y')
  // 静态 ID(非 useId),避免 React 18 useId 在 SSR/CSR 之间偶尔漂移导致 hydration mismatch。
  // Sidebar 内部会再派生 desktop/mobile 两个 nav id,确保两个 <nav> 元素不会共享同一 id。
  const sidebarId = 'main-sidebar'

  // --ai-panel-occupy CSS 变量(2026-07-30 修订:不再用于 paddingLeft,仅供 WebWorkPanel 计算最大宽度)。
  // 旧架构(已废弃):work-area-portal-root 用 padding-left:var(--ai-panel-occupy) 避让 fixed AISidePanel,
  //   但 padding-left 压缩整个 work-area(包括 TagsView)→ 标签栏反复消失。
  // 新架构:AISidePanel 移入 flex 流,自然占据空间,work-area-portal-root 无 padding-left。
  //   --ai-panel-occupy 仍同步到 :root,供 WebWorkPanel 读取计算自身最大可用宽度。
  // R65:桌面更新胶囊只在 Tauri 壳内挂载;更新提示/PWA/埋点下沉到 DeferredChrome 叶子组件,
  // 首屏空闲后才挂载。此前用两个 state 在 GlobalShell 内触发,会让整个壳(含 AISidePanel、
  // Sidebar、TagsView)在首屏水合后再整树重渲染两次,实测制造约 600ms 长任务。
  const [tauriHost, setTauriHost] = React.useState(false)
  React.useEffect(() => {
    if (isTauri()) setTauriHost(true)
  }, [])
  // 性能修复(2026-07-25):拆分为单字段 selector,避免订阅 isResizing/activeWorkspace
  // 等高频变化字段触发整棵路由树重渲染(原 `{ open, width } = useAiPanelStore()` 等价于全订阅)。
  const aiOpen = useAiPanelStore((s) => s.open)
  const aiWidth = useAiPanelStore((s) => s.width)
  const aiFloatMode = useAiPanelStore((s) => s.floatMode)
  const aiFloatMinimized = useAiPanelStore((s) => s.floatMinimized)
  // 2026-08-17 工作展示区折叠:true 时隐藏 work-area,AI 面板占满右侧(用户需求)
  const workAreaCollapsed = useAiPanelStore((s) => s.workAreaCollapsed)
  // 2026-12-20 首屏瘦身:内置浏览器面板默认收起时内部渲染 null;此前动态组件仍常驻挂载，
  // 导致其 30 万字节客户端分包在每页首屏静置时就被下载。只在真正打开时挂载。
  const workPanelOpen = useWorkPanelStore((s) => s.open)
  const currentUserId = useAuthStore((s) => s.user?.id)
  // 2026-11-28:总管工作区路由(工作台/智能体/待你确认)进入时,AI 面板自动切到总管形态。
  // 放在 GlobalShell 而不是工作区组件里:GlobalShell 的 effect 一定晚于 store 水合,
  // 不会被 persist 的 merge 覆盖回 false。
  // 2026-12-11 补:只在 docked 档(≥1280)自动开 —— 手机档(<640)面板是全屏抽屉,
  // 一开就把 /master 整页盖死(实测 390px 进页只看到面板的「空工作区」,智能体库进不去)。
  // 窄屏用户点页头「总管对话」自己叫出来,要收起也点得到。
  React.useEffect(() => {
    if (pathname !== '/master' && !pathname.startsWith('/master/')) return
    if (getPanelBucket(readViewportWidth()) !== 'docked') return
    useAiPanelStore.getState().openMaster()
  }, [pathname])
  // 2026-11-25:TRAE 同款「AI 一开浏览器小窗自动出现」;基线之外的 Browser Hub
  // 新会话会开原生监看窗。只在 Tauri + 已登录时工作(见 hook 内注释)。
  useAutoAiPip()

  // 共享屏「问 AI」出口注册(2026-12-08):packages/app 的 EmptyState/ErrorState 在既无
  // 显式 onAskAi 又无 AiAskScope 时落到这个桥 —— 打开右侧 AI 面板,把上下文预填进
  // 输入框但不自动发送(是否发送由用户决定,同 AiAssistButton 的 drafted 语义)。
  React.useEffect(() => {
    return registerAiAskOpener((prompt) => {
      useAiPanelStore.getState().openPanel()
      useChatStore.setState({ draftInput: prompt, draftAutoSend: false })
      return true
    })
  }, [])

  // 2026-12-03:原生的停靠浏览器与前端 store 的对账已移到 TagsView。
  // 原因(实测):WebView2 里这段 effect 在根布局挂载阶段并不可靠触发(9 秒内零次 invoke),
  // 而对账必须"一定有人跑"才有意义 —— 顶部标签栏是唯一必然渲染且用户能看见的位置,
  // 由它自己轮询原生标签、并在需要时补建 docked Tab(顺带展开工作区)。

  // 2026-09-13 性能修复:此处**不要**订阅 useNavigationStore 的 pending。
  // GlobalShell 包着整棵路由树(children),在这里订阅会让每次点击侧栏都重渲染全站,
  // 实测给 click→pushState 增加 85ms 并产生 56ms 首帧同步长任务。
  // 需要 pending 的覆盖层已下沉为叶子组件 NavLoadingOverlay(自带订阅)。
  // 2026-07-26 用户反馈:TagsView 从 GlobalShell 移到 MainShell(只覆盖 main 同宽容器)
  // 之前放右列顶部会横跨 work-area-portal-root + WebWorkPanel,违反"只覆盖 main 同宽"要求
  // 现在 TagsView 跟随 MainShell 一起渲染,所有 (main) 路由组都能看到,
  // 非 (main) 路由组(marketing/auth/sso 等)不显示(因为没有 MainShell)
  // MainShell 内部:无 tag 时显示 placeholder,首帧直接渲染,SSR 安全

  // 桌面端快捷键全局监听(2026-07-26 迁移:从 NativeTopBar 移到 GlobalShell,
  // 因为 NativeTopBar 已删除,窗口控制按钮跟随 TagsView 一起搬到 MainShell 内部)
  // - 全局路由都能响应 Ctrl+R / F12 / Ctrl+Q
  // - 走 dispatchMenuAction 单一逻辑源
  // L5782(2026-10-02):此前写成 `void dispatchMenuAction(id)`,把 IPC 的 rejection 整块吞掉
  // —— "按了毫无反应"与"按了但原生侧拒绝(窗口没了 / 权限被拒 / 契约漂了)"在账面上同形。
  // 派发语义一字未改,只把失败喊出来(与本仓"失败必须响 / 不得把没判写成判过了"同一条禁令)。
  useNativeShortcuts((id) => {
    void dispatchMenuAction(id).catch((e: unknown) => {
      console.warn('[desktop-shortcut] dispatchMenuAction failed:', id, toUserFriendlyMessage(e))
    })
  })

  // 运行时同步 CSS 变量(跟随用户拖拽 AI 面板宽度 / 关闭面板)
  // +6:AI 面板右边缘与工作区卡片之间固定 6px 间距(用户强制要求,不可更改)
  // 浮窗模式(floatMode)或最小化时:occupy=0,面板 fixed 定位不占 flex 空间
  // 2026-11-11:再叠加形态档判定 —— 640–1279 按 lib/ai-panel-bucket 一律走浮窗,
  // 停靠列在该区间不存在。只看 store.floatMode 会在「首帧/缩放到该区间而面板内 effect
  // 尚未跑」的窗口里把 occupy 算成 width+6,右侧工作区被凭空让出一条空列。
  // 监听 resize:窗口跨档时不依赖 store 变更也能立刻收口。
  React.useEffect(() => {
    const sync = () => {
      const docked =
        aiOpen &&
        getPanelBucket(readViewportWidth()) === 'docked' &&
        !aiFloatMode &&
        !aiFloatMinimized
      document.documentElement.style.setProperty(
        '--ai-panel-occupy',
        `${docked ? aiWidth + 6 : 0}px`,
      )
    }
    sync()
    window.addEventListener('resize', sync)
    return () => window.removeEventListener('resize', sync)
  }, [aiOpen, aiWidth, aiFloatMode, aiFloatMinimized])

  // 小尺寸侧边栏折叠(2026-11-29 收敛为单一断点 <1024):
  // - JS 层:Sidebar 内部 useMediaQuery('(max-width: 1023px)')
  //   → effectiveCollapsed,窄视口(手机+平板)一律渲染折叠态(竖排 footer、方形 logo、隐藏文字)。
  //   useMediaQuery 已改为 isomorphic layout effect(2026-09-09),hydration 后 paint 前
  //   完成纠正,无可见闪烁;SSR 初始值 false 与服务端一致,无 hydration mismatch。
  // - CSS 层兜底:globals.css <1024px 对 aside[data-viewport-collapsed='true'] 强制 60px
  //   宽 + 隐藏长 logo,覆盖 SSR 展开 HTML → hydration 前的间隙。
  //   (2026-11-29:手机 <640px 的 display:none 例外已删除 —— 它把底部动作按钮一起藏掉;
  //    现在手机也是 60px 折叠条,AI 全屏面让开折叠条宽度)
  // - 历史:2026-08-02 曾用"纯 CSS 不改 state"方案(max-[1023px] 宽度覆盖),2026-09-07 起
  //   演进为上述 JS+CSS 双层方案(纯 CSS 无法切换 footer 竖排/折叠 header 的 React 分支)。
  // - collapsed 状态已下沉到 Sidebar 内部(2026-09-04 性能优化),GlobalShell 不再持有。

  // 2026-08-05 性能优化:useCallback 稳定回调引用,配合 React.memo(Sidebar) 防止
  // GlobalShell 重渲染时 Sidebar 因 props 引用变化而跟随重渲染。
  const handleCloseMobile = React.useCallback(() => setMobileOpen(false), [])
  const handleOpenMobile = React.useCallback(() => setMobileOpen(true), [])

  const isAuthenticated = useAuthStore((s) => s.isAuthenticated)
  const token = useAuthStore((s) => s.token)
  const refreshToken = useAuthStore((s) => s.refreshToken)

  /**
   * 页面刷新后自动续期恢复 + bootstrap 静默刷新(2026-08-11 修复,2026-08-14 去并发化)
   *
   * 背景:
   * - isAuthenticated 持久化到 localStorage(页面刷新后恢复为 true)
   * - token / refreshToken 不持久化(安全,防止 XSS 窃取)
   * - httpOnly auth_token cookie 由后端 Set-Cookie 管理,JS 无法读取
   *
   * 修复(2026-08-14):移除场景 B 的 refreshAccessToken() 并发刷新。
   * 原因:GlobalShell 与 useAuthBootstrap 同时发 /auth/refresh 会导致后端 refresh token
   * 单次轮转冲突,触发 RFC 6749 §10.4 family 吊销,自动登录丢失。
   * 现在完全交给 useAuthBootstrap 统一处理刷新,GlobalShell 只负责在 token 恢复后
   * 启动自动续期(startAutoRefresh)。
   *
   * 流程:
   * 1. 页面刷新后 isAuthenticated=true 但 token=null(常态)
   * 2. useAuthBootstrap 统一静默刷新获取新 token
   * 3. token 恢复后,本 effect 因依赖变化重新执行,启动 startAutoRefresh
   * 4. 若 refresh cookie 也过期 → useAuthBootstrap 内 expireSession(),isAuthenticated 降级为 false,
   *    本 effect 不再启动 startAutoRefresh,用户下次主动操作时触发登录弹窗
   */
  React.useEffect(() => {
    // 场景:内存已有 token + refreshToken,直接恢复自动续期
    if (isAuthenticated && token && refreshToken) {
      try {
        const raw = localStorage.getItem('ihui-login-prefs')
        const autoRenew = raw ? (JSON.parse(raw).autoRenew ?? true) : true
        if (autoRenew) startAutoRefresh()
      } catch {
        startAutoRefresh()
      }
    }
  }, [isAuthenticated, token, refreshToken])

  React.useEffect(() => {
    if (!mobileOpen) return
    // 层栈注册:mobileOpen → 入栈(成为栈顶);close/unmount → 出栈。
    pushOverlay(MOBILE_MENU_OVERLAY_ID)
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        // 只让栈顶那一层消费 Esc:多层同时打开时,一次 Esc 关最上层
        if (!isTopOverlay(MOBILE_MENU_OVERLAY_ID)) return
        setMobileOpen(false)
      }
    }
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('keydown', onKey)
      popOverlay(MOBILE_MENU_OVERLAY_ID)
    }
  }, [mobileOpen])

  // 移动端菜单按钮节点(2026-09-13 从 <GlobalTopBar mobileMenu={...}> 内联 JSX 提取):
  // 原先每次 GlobalShell 渲染都生成新元素 → GlobalTopBar 的 memo 永远失效。
  // useMemo 后引用稳定,仅 mobileOpen 变化时才更新。
  // 视觉/交互沿用 2026-07-31 定版:
  // - 改用 nav-styles.ts 共享的 TOPBAR_BTN_BASE + TOPBAR_BTN_W9,跟 GlobalTopBar
  //   的搜索/Plus/chevron/窗口控制 4 类按钮字节级一致(同 bg-card / hover:bg-accent / focus-visible:bg-accent)
  // - icon 用 h-3.5 w-3.5 (14px) 跟顶栏 Plus / 窗口控制 X 完全统一;h-9 w-9 经 TOPBAR_BTN_W9 应用
  // - 跟 X 关闭按钮共用 base 后,移动端两个按钮视觉/交互/焦点环完全一致
  // - 仅 <640px 显示(min-[640px]:hidden);抽屉打开时提升 z-popover(2001) 保证可点回
  const mobileMenuNode = React.useMemo(
    () => (
      <Button
        variant="ghost"
        size="icon"
        onClick={() => setMobileOpen((o) => !o)}
        className={cn(
          // 2026-12-03:去掉 ml-1.5(6px)。顶栏内层 flex 与工作区卡片同起点(x=60,侧栏右缘),
          // 再叠 6px 会让「第一个按钮容器左缘 66」和「工作区卡片左缘 60」差一条 6px 竖缝
          // (用户实报"第一个按钮容器左侧跟下面工作区容器左侧没对齐")。归零后两者同一条线。
          // 2026-12-27 补齐契约:本按钮是 <640px 顶栏内**首个可见首控件**,必须带 data-topbar-lead;
          // GlobalTopBar 量它的 left 写 --topbar-content-left,MainShell 卡片全断点按该值对齐(勿删改)。
          'relative shrink-0 min-[640px]:hidden',
          mobileOpen && 'z-popover',
          TOPBAR_BTN_BASE,
          TOPBAR_BTN_W9,
        )}
        data-topbar-lead=""
        aria-label={mobileOpen ? t('close') : t('menu')}
      >
        {mobileOpen ? <X className="h-3.5 w-3.5" /> : <PanelLeftOpen className="h-3.5 w-3.5" />}
      </Button>
    ),
    [mobileOpen, t],
  )

  // /login 路由:嵌入式二维码面板(mobile-rn WebView/iframe 加载)或 QR 完整模式,
  // 不需要 Sidebar / AISidePanel / WebWorkPanel,只渲染 children(PageClient.tsx 内容)。
  // 2026-08-04 修复:此前 /login?method=qr&embed=true 被 GlobalShell 包裹,
  // 导致 iframe 加载的页面显示首页导航 + 任务列表,二维码面板被布局覆盖不可见。
  // 放在所有 hooks 之后,避免违反 React hooks 规则(条件 return 不能在 hooks 调用之前)。
  if ((AI_ENTRY_EXEMPT_PATHS as readonly string[]).includes(pathname)) {
    return <TooltipProvider>{children}</TooltipProvider>
  }

  return (
    <TooltipProvider>
      <>
        {/* 布局结构(2026-07-30 彻底根治:AI 面板从 fixed 改为 flex 流内布局):
          左列 = <Sidebar />                          全高侧边栏
          右列 = <flex-row>                           横向排列
                   <AISidePanel />                    AI 面板(flex item,open 时占 width px)
                   <work-area-portal-root>            内容区(flex-1,含 MainShell = TagsView + 工作区卡片)
                   <WebWorkPanel />                   右侧内置浏览器面板
          TagsView + 窗口控制按钮由 MainShell 内部渲染,严格匹配 main 同宽容器。
          AISidePanel 不再用 fixed 定位,改为 flex 子元素自然占空间,彻底消除 padding-left 压缩问题。 */}
        {/* 移动 App(WebView/内嵌浏览器)端到端边缘渲染适配(2026-09-06 补全):
           - viewport-fit=cover(layout.tsx)声明后,`100vh`(h-screen)在刘海屏=整机高度(含状态栏),
             仅加 pt 会把底部内容挤出屏外。改用 h-dvh(动态视口高)让壳贴合当前可见视口,
             不会因 URL 栏/状态栏开合而溢出。
           - pt-[env(safe-area-inset-top)]:整体下移,避开顶部系统状态栏(时间/信号/电量那行)。
           - pb-[env(safe-area-inset-bottom)]:底部预留,避开 Home 指示条(全面屏手势条)。
           - 桌面/普通浏览器 env()=0,dvh≈vh,样式完全不变。 */}
        <div
          data-global-shell=""
          className="flex h-dvh overflow-hidden pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)]"
        >
          {/* 左列:桌面端全高侧边栏(占据左上角,不再有 40px 顶部空)
              轻壳路由(LIGHT_SHELL_PATHS)整列不渲染:页面自带返回键,不给单任务页塞全站菜单。 */}
          {!isLightShell && (
            <React.Suspense
              // 2026-08-28 CLS 根治:此前 fallback={null},Sidebar 因内部 useSearchParams() 在
              // 预渲染/挂起阶段不渲染,懒加载完成后才以 160px 宽度插入 flex 流,
              // 把右列 work-area 从 x=0 全宽挤到 x=160 —— 一次性 0.30 CLS(web-vitals.spec.ts 实锤)。
              // 修复:fallback 渲染等宽占位 aside,预留与真实 Sidebar 相同的空间:
              // - width 引用 layout.tsx inline script 预设的 --sidebar-width(160-180,fallback 160;
              //   折叠持久化时 inline script 预设 60px),与 sidebar.tsx 真实 aside 的宽度策略一致
              // - data-viewport-collapsed="true" 复用 globals.css <1024px 强制 60px 规则,
              //   移动端占位与真实 sidebar 行为字节级一致
              // - bg-background 避免占位期间透出底色闪烁
              fallback={
                <aside
                  aria-hidden
                  // 与真实桌面侧栏同锚点:沉浸模式隐藏时占位也要一起收,否则留下 160px 空洞
                  data-main-sidebar=""
                  data-viewport-collapsed="true"
                  className="relative h-screen shrink-0 bg-background"
                  // fallback 宽度取几何档(不再写字面量 160px),与真实 Sidebar 同一来源
                  style={{ width: `var(--sidebar-width, ${SIDEBAR_WIDTH}px)` }}
                />
              }
            >
              <Sidebar
                id={sidebarId}
                mobileOpen={mobileOpen}
                onCloseMobile={handleCloseMobile}
                onOpenMobile={handleOpenMobile}
                initialCollapsed={initialSidebarCollapsed}
              />
            </React.Suspense>
          )}
          {/* 右列:flex-row 横向排列(AISidePanel + work-area + WebWorkPanel)
            2026-07-30 彻底根治:AISidePanel 从 fixed 改为 flex 子元素,
            不再需要 padding-left 避让,TagsView 永不被压缩。
            flex-row 保证三者横向并列:AISidePanel(左,可折叠)→ work-area(flex-1)→ WebWorkPanel(右)。 */}
          <div data-ai-row="" className="flex min-h-0 flex-1 flex-row overflow-hidden">
            {/* 提问自动唤起常驻挂载(2026-12-13):不渲染 DOM,只在 WS 收到 ai_question 时
                切会话并打开面板。不能放进 AISidePanel 内容树 —— 面板收起时那棵树会卸载。 */}
            {!isLightShell && <AIQuestionAutoOpen />}
            {/* AISidePanel(2026-07-30 彻底根治:从 fixed 改为 flex 流内布局)
            - 旧架构根因:AISidePanel 用 fixed 定位 + work-area-portal-root 用 padding-left 避让,
              padding-left 压缩整个 work-area(包括 TagsView),导致标签栏反复消失
            - 新架构:AISidePanel 作为 flex-row 第一个子元素,open 时占 width px,close 时 width:0
            - flex 布局保证 AISidePanel 与 work-area-portal-root 永不重叠,TagsView 永不被压缩
            - --ai-panel-occupy CSS 变量仍同步到 :root(供 WebWorkPanel 计算最大可用宽度)

            2026-12-20 首屏 AI 面板直出(用户实报"刚打开页面 AI 面板要等好久"):
            AISidePanel 早已是静态 import,外层 React.Suspense 是 2026-08 为旧 next/dynamic
            预留的遗物。保留它会把展开态整块面板推进 Next 的 hidden 流式分块(B:1/S:1),
            首帧只画骨架,必须等客户端执行 $RC/$RV 才替换;而 $RC 的批处理会让连续分块
            至少再等 300ms,内置浏览器/后台页 rAF 暂停时更久。去掉该边界后真实面板直接
            内联进首屏 HTML,不再依赖任何脚本调度或骨架占位。 */}
            {!isLightShell && <AISidePanel />}
            {/*
            work-area-portal-root:作为 TagsView 搜索弹层(TagsViewSearchButton) 的 portal 目标。
            overflow-hidden 裁剪搜索弹层 slide-in-from-top 动画的初始 translateY(-100%)。
            flex-1 min-h-0 让内容区在 flex 容器中正确填充并允许子元素滚动。
            不再有 padding-left(AISidePanel 已移入 flex 流,自然占据空间)。
          */}
            <div
              id="work-area-portal-root"
              className={cn(
                'relative flex min-w-0 flex-1 min-h-0 flex-col overflow-hidden',
                // 2026-08-17 工作展示区折叠:true 时整个右侧内容区隐藏,AI 面板 flex-1 占满
                workAreaCollapsed && 'hidden',
              )}
            >
              {/* 全局导航进度条 + 内容区加载覆盖层(2026-08-05 立):
                点击侧边栏链接时立即显示进度条 + 骨架屏覆盖内容区,
                消除"点击后内容区无反应"的间隙。位于 work-area-portal-root 内部,
                absolute 定位依赖父级 relative 容器。 */}
              <NavigationProgress />
              {/* 移动端菜单按钮(2026-07-31 第十三次重写,改用 GlobalTopBar 注入方式):
                - 原方案:absolute left-2 top-2 z-modal,在 work-area 内绝对定位
                  → 根因:与 TagsViewSearchButton (36x36 bg-card,同位置 left:0) 物理重叠,
                    即使 z-modal 也无法在所有 stacking context 下稳定覆盖
                - 新方案:作为 GlobalTopBar flex 流的第 0 个元素,物理上不重叠任何现有按钮
                - 仅 <640px 显示(min-[640px]:hidden,2026-09-07 从 1024 下调、
                  2026-10-11 再下调 768→640 —— Trae 内置浏览器 ~718px 窄面板里 768 断点
                  会把桌面侧栏整条隐藏):
                  640-1023px 侧边栏常驻 60px 图标条,无需抽屉入口,且消除 46px 内容左偏移) */}
              {/* 子页面统一返回键自动声明器(2026-09-09 立,用户反馈"还有页面有遗漏"):
                  路径深度 ≥ 2 的子页面自动向顶栏声明返回意图(一级父路由为降级落点),
                  页面级自定义声明(useTopBarBack/<BackButton/>)优先,一级列表/营销/分享页不声明。
                  放 GlobalTopBar 旁挂载一次即可,/login 早退分支(上方)不经过此处。 */}
              <TopBarBackAutoRegister />
              {/* 2026-12-14 布局稳定(实测修 CLS)：顶栏是懒加载分包，Suspense 的 fallback 原先是 null，
                  于是它一到场就把下方整块内容推下去 50px(首页实测 689ms 处 0.031、移动端 44px)。
                  这里给一个同高占位：桌面 8+36+6=50px、窄屏 4+36+4=44px，与 GlobalTopBar 根节点同口径，
                  顶栏到场时原地替换，不再推动内容。 */}
              <React.Suspense
                fallback={
                  <div
                    aria-hidden="true"
                    className="shrink-0 pt-1 pb-1 pr-2 min-[1024px]:pt-2 min-[1024px]:pb-1.5"
                  >
                    <div className="h-9" />
                  </div>
                }
              >
                <GlobalTopBarMemo mobileMenu={mobileMenuNode} />
              </React.Suspense>
              {/* 2026-08-01 架构改动:WebWorkPanel 从右列独立区域改为嵌入 work-area 内覆盖 children
                (用户规则:"不允许额外出来一个窗口,所有内容必须在工作内容展示区内展示")
                - relative 容器包裹 children + WebWorkPanel
                - WebWorkPanel 内部 absolute inset-0 覆盖 children(MainShell 工作区卡片)
                - open=false 时 WebWorkPanel return null,children 正常显示
                - open=true 时 WebWorkPanel 替换展示工作区内容(非右列独立窗口) */}
              <div data-work-area-content="" className="relative flex min-h-0 flex-1 flex-col">
                {/*
                  内容区加载覆盖层 —— 2026-09-13 已下沉为独立叶子组件 NavLoadingOverlay。
                  原因:覆盖层需要订阅 pending,而 GlobalShell 包着整棵路由树(children),
                  在这里订阅会让每次点击都重渲染全站;下沉后 GlobalShell 零重渲染。
                  时序(delay-150 淡入 / duration-75 淡出)与"始终在 DOM 中"的设计
                  见 NavLoadingOverlay.tsx 内说明。
                */}
                <NavLoadingOverlay />
                {children}
                {workPanelOpen ? <WebWorkPanel /> : null}
              </div>
            </div>
          </div>
        </div>
        {/* 更新/安装提示、埋点等非首屏 chrome 下沉为独立叶子组件，空闲后才挂载，
            不再因为 ready 状态翻转把 GlobalShell 整棵树重渲染一遍。 */}
        <DeferredChrome userId={currentUserId} />
        {/*
        工作区人工审计确认弹窗移到 DeferredChrome 空闲期挂载:挂载时会拉 pending 列表兜底,
        不会漏掉此前到达的权限请求;首屏不再为此发请求/加载弹窗代码。
      */}
        {/* 桌面端应用更新常驻胶囊(平台独占:仅 Tauri 环境渲染,浏览器端不加载)。
          内部调用 useUpdateReady hook,启动静默检查 + 监听托盘菜单 desktop-check-update 事件。 */}
        {tauriHost ? <UpdatePrompt /> : null}
        {/* 页面访问与全局行为埋点已移入 DeferredChrome,空闲后挂载。 */}
        {/*
        Agent 任务进度 popover(2026-07-27 v6):
        trigger + popover 已内嵌到 MessageInput 输入框附加栏(上方居中),
        点击 trigger 弹小 popover 显示 plan steps 列表,不再全局挂载底部大弹窗。
      */}
        {/* 移动端实时语音常驻入口(2026-12-03):只在 <640px 出现,桌面由输入框工具栏承担。 */}
        <MobileVoiceFab />
      </>
    </TooltipProvider>
  )
}

/**
 * 首屏空闲后才挂载的非关键 chrome。状态只属于本叶子组件，
 * 到点挂载时不会触发 GlobalShell 整树重渲染（2026-12-22 性能修复）。
 */
function DeferredChrome({ userId }: { userId?: string }) {
  const [ready, setReady] = React.useState(false)
  React.useEffect(() => {
    let cancelled = false
    const enable = () => {
      if (!cancelled) setReady(true)
    }
    const idleWindow = window as IdleCallbackWindow
    if (typeof idleWindow.requestIdleCallback === 'function') {
      const id = idleWindow.requestIdleCallback(enable, { timeout: 2500 })
      return () => {
        cancelled = true
        idleWindow.cancelIdleCallback?.(id)
      }
    }
    const timer = window.setTimeout(enable, 1200)
    return () => {
      cancelled = true
      window.clearTimeout(timer)
    }
  }, [])
  if (!ready) return null
  return (
    <>
      {/* 更新/安装提示:统一顶部居中挂住(与 RN 端更新卡对齐)。 */}
      <div
        className="pointer-events-none fixed right-0 top-1.5 z-modal flex flex-col items-center gap-2 px-4"
        style={FLOATING_BANNER_ANCHOR_STYLE}
      >
        <div className="pointer-events-auto w-full max-w-md">
          <AppVersionGatePrompt />
        </div>
        <div className="pointer-events-auto w-full max-w-md">
          <PWAUpdatePrompt onUpdate={() => window.location.reload()} />
        </div>
      </div>

      {/* PWA 安装提示:右下角,小尺寸并 30 秒自动关闭 */}
      <div className="pointer-events-none fixed inset-x-0 bottom-4 z-modal flex justify-end px-4">
        <div className="pointer-events-auto w-full max-w-[320px]">
          <PWAInstallPrompt />
        </div>
      </div>
      {/* SW 更新侦测(PWAUpdatePrompt 的派发端) */}
      <PwaUpdateWatcher />
      {/* 页面访问埋点:pathname 变化自动上报 visit_logs */}
      <VisitTracker />
      {/* 全局行为埋点:自动采集点击/搜索/下载/表单提交 → analytics_events */}
      <AnalyticsCapture />
      {/* 工作区权限确认弹窗:空闲挂载时拉取 pending 列表兜底(不漏请求) */}
      <WorkspacePermissionRequestDialog userId={userId} />
    </>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
