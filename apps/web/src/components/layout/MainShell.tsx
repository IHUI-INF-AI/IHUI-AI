// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { usePathname } from 'next/navigation'
import { WorkspacePortalScope } from '@ihui/ui-react'
import { useAuthStore } from '@/stores/auth'
import { GlobalErrorBanner } from '@/components/common/GlobalErrorBanner'
import { ConnectivityBanner } from '@/components/layout/ConnectivityBanner'
import { GenAppWorkspaceHost } from '@/gen-app/workspace-host-gate'
import { FamilyNavBar } from '@/components/layout/FamilyNavBar'
import { WorkspaceErrorBoundary } from '@/components/layout/workspace-error-boundary'
import {
  buildWorkspaceScrollKey,
  currentWorkspaceSearch,
  recallWorkspaceScroll,
  rememberWorkspaceScroll,
} from '@/lib/workspace-scroll-memory'
import { useFlushWorkspaceScrollMemory } from '@/hooks/use-flush-workspace-scroll-memory'

/**
 * MainShell — (main) 路由组的工作区卡片容器(2026-07-30 第十四次修订:精简)
 *
 * ── 术语定死:「工作区」= 本文件渲染的这张卡片容器(2026-12-27 李总确认,勿改口径) ──
 * 全项目(含用户与 AI 对话)说「工作区」,唯一所指 = 下面的工作区卡片 [data-workspace-card]:
 *   顶部标签栏/顶栏下方、AI 面板右侧、独立背景色(bg-shell-panel)的整块圆角内容容器,
 *   右/下各留 8px 到窗口边,内部唯一滚动容器是 <main id="main">。
 * ❌ 不是左侧「AI 面板」(黑色竖栏,data-testid="ai-panel-root");
 * ❌ 也不是 AI 面板顶部工作区绑定选择器显示的「空工作区」(那是本机文件夹绑定 chip,另一概念)。
 * 约定:布局/预览/文件/漂移/层级类需求说「工作区」一律指这里;DOM 选择器统一 [data-workspace-card]
 *   (同节点带 role="region" + aria-label="工作区");新增页面内容必须挂在 <main id="main"> 内,
 *   不得绕开卡片另起容器或让浮层盖住 AI 面板/标签栏。
 * 口径文档:docs/UI_GUIDELINES.md §15;契约锁:__tests__/workspace-region-contract.test.ts。
 *
 * 历史沿革(2026-07-30 修订):
 * - 原 MainShell 内含顶栏(拖拽 + 窗口控制 + TagsView + Globe 入口)
 * - 现顶栏逻辑已迁移至 GlobalTopBar(GlobalShell 全局挂载,所有路由组共享)
 * - MainShell 仅保留"工作区卡片"容器:bg-shell-panel 圆角卡片 + main 内容槽
 *
 * 布局:
 *   <div pb-2 pr-2 min-h-0 flex-1>           ← 外层 wrapper(底部 8px + 右侧 8px,与 GlobalTopBar 的 pt-2/px-2 互补)
 *     <div bg-shell-panel rounded-xl flex-1>   ← 工作区卡片
 *       <main p-3>{children}</main>
 *     </div>
 *   </div>
 *
 * 显式订阅 useAuthStore 触发 (main) 路由组认证态变化重渲染(原顶栏副作用保留)。
 * 桌面端(Tauri)逻辑(8 方向 resize + 窗口控制 + 拖拽 + 主题跟随 + 托盘状态)
 * 全部迁移到 GlobalTopBar,本组件仅承担工作区卡片容器职责。
 *
 * 平台独占:仅 web 端,desktop Tauri 桌面端特殊行为由 GlobalTopBar 接管。
 */
export function MainShell({ children }: { children: React.ReactNode }) {
  // 显式订阅以触发 (main) 路由组的认证态变化(2026-07-30:从原顶栏副作用保留)
  useAuthStore((s) => s.isAuthenticated)

  // 2026-11-10 根治「右侧工作区向上偏移」(用户实拍定位):
  // main 是全站唯一持久滚动容器(overflow-y-auto),TagsView/侧栏切换路由时它不重建,
  // 上一页的 scrollTop 会原样带到新页面 → 新页面顶部内容(返回区/标题)被顶出可视区,
  // 看起来就是"工作区整体向上偏移"。Next.js 的 scrollRestoration 只管 window 滚动,
  // 管不到这个自定义容器,所以必须在 pathname 变化时绘制前归零。
  // 2026-12-20 增强为按路由记忆滚动位置:首次进入仍归零(保持原修法),返回已打开页面时恢复上次位置,
  // 兼顾"不串页"与"多标签切换不丢阅读进度"。
  const pathname = usePathname()
  const mainRef = React.useRef<HTMLElement | null>(null)
  const pathnameRef = React.useRef(pathname)
  const getMainScrollKey = React.useCallback(
    (path: string) =>
      buildWorkspaceScrollKey({ scope: 'main', pathname: path, search: currentWorkspaceSearch() }),
    [],
  )
  React.useLayoutEffect(() => {
    const el = mainRef.current
    pathnameRef.current = pathname
    if (el) el.scrollTop = recallWorkspaceScroll(getMainScrollKey(pathname))
  }, [pathname, getMainScrollKey])
  const handleMainScroll = React.useCallback(
    (event: React.UIEvent<HTMLElement>) => {
      rememberWorkspaceScroll(getMainScrollKey(pathnameRef.current), event.currentTarget.scrollTop)
    },
    [getMainScrollKey],
  )

  useFlushWorkspaceScrollMemory()

  // 远程控制是手机远控电脑的独占画面：不套工作区卡片/外边距，避免连接过程在 WebView 里
  // 露出侧栏、顶栏或带圆角的 Web 工作区壳层（2026-12-31 李总反馈连接时出现杂乱 Web 界面）。
  // 仍保留全屏可滚动容器，桌面宽屏进入设备列表时不会被 body 的 overflow:hidden 截断。
  if (pathname === '/remote') {
    return (
      <div
        data-remote-standalone=""
        className="flex h-dvh w-full flex-col overflow-y-auto bg-background"
      >
        {children}
      </div>
    )
  }

  return (
    // WorkspacePortalScope(2026-12-28 根治):挂在本作用域下的 Dialog/Sheet/Drawer/SearchInput
    // 默认 portal 进卡片 [data-workspace-card],不再挂 document.body 按整窗定位/盖住 AI 面板与标签栏;
    // 全局弹层(登录/更新/通知)在本组件之外,仍走 document.body。不产生 DOM,不影响布局。
    // 外层 wrapper:底部 + 右侧各 8px 间距(与右侧工作区列容器的顶部 8px/窄屏 4px、
    // 窗口左右侧避让共同构成 work-area 周围的 8px 视觉缓冲)。
    // 顶部间距由不会消失的 #work-area-portal-root 统一承担(2026-12-29 根治:此前寄居在
    // GlobalTopBar 内部 pt-2,隐藏/替换顶栏时顶部窄边会被一起顶没——现与顶栏渲染状态解耦)。
    // 左侧间距由 AISidePanel 容器 mr-1.5 (6px) 提供(打开态=面板右边缘到卡片左边缘 6px;
    // 关闭态=width=0 + mr-1.5 = 6px 占位),此处不再加 pl-2 避免叠加导致 14px 错乱。
    //
    // pl-[var(--topbar-content-left)] — 全断点唯一左侧口径(2026-12-27 根治):
    // 变量值 = 顶栏内「首个可见首控件」(当前即搜索按钮)相对 work-area 的 left(GlobalTopBar 实测,
    // 首控件贴 work-area 左缘 → 常态 0)。收回/打开按钮已归位左侧侧边栏头部,顶栏不再有汉堡。
    // 此前两处各写一份口径导致反复错位:2026-12-04 给 <640 单独加 pl-2(8px)「与右侧对称」,
    // 而顶栏首控件 left=0 → 卡片比第一个按钮右偏 8px(2026-12-27 用户实拍)。
    // 现在窄/宽档都只吃这一条变量:SSR 首屏由 globals.css :root 给 0px(与首控件同线),
    // JS 执行后由 GlobalTopBar 的 ResizeObserver 按实测值覆盖。
    // 禁止再按断点另写 pl-2 / min-[640px]:pl-*(等于再造第二份口径,必然错位);对齐契约见
    // e2e/topbar-workarea-align.spec.ts(宽档 + 窄档各一条)。
    <WorkspacePortalScope>
      <div
        data-workspace-frame=""
        className="flex min-h-0 flex-1 flex-col pb-2 pr-2 pl-[var(--topbar-content-left)] cursor-default"
      >
        {/* 工作区卡片:仅包含 main 内容
          - bg-shell-panel rounded-xl 保持卡片视觉
          - flex-1 + min-h-0 填充剩余高度
          - overflow-hidden 裁剪子元素溢出 + 保持圆角不被覆盖
          - isolate + transform:translateZ(0) = 「封闭画框」(2026-12-27):
            卡片自己成为层叠上下文 + 内部 position:fixed 的包含块。
            这样页面/预览里的 fixed 浮层(如首页分页圆点)不再相对整个窗口定位、不再漂出工作区,
            z-index 也只在卡片内比较,压不到 AI 面板/标签栏;所有内容一律锁在工作区内。
          - cursor-default:覆盖外层(工作区内是默认光标) */}
        <div
          className="workspace-container bg-shell-panel relative isolate flex min-h-0 flex-1 flex-col overflow-hidden rounded-xl cursor-default [transform:translateZ(0)]"
          role="region"
          aria-label="工作区"
          data-workspace-card
        >
          <main
            ref={mainRef}
            id="main"
            tabIndex={-1}
            onScroll={handleMainScroll}
            // 2026-08-01 用户要求"完全去掉 padding,内容占满工作内容展示区":
            // 原 p-3 → laptop:p-8(桌面 32px 四边留白)导致编辑器等所有页面四边有留白,
            // 用户反馈"为啥不占满啊"。现改为无 padding,内容完全贴工作区卡片边缘。
            // 各页面如需内部留白应自行在页面组件内设置(统一为 px-4 py-4)。
            // 2026-08-05 性能优化:content-visibility:auto + contain-intrinsic-size:1000px
            // 让浏览器跳过副屏外内容的渲染,显著提升首帧渲染速度。
            // 2026-08-11 移除 content-visibility + contain-intrinsic-size:
            // 根因:content-visibility:auto 是已知浏览器渲染 bug 来源,
            // 部分浏览器会错误跳过应当可见的内容渲染,导致页面空白/不显示。
            // 用户反馈"点击页面按钮后右侧工作展示区显示错误,没有页面,程序崩溃"。
            //
            // 2026-10-23 G-828 代裁:不得恢复 content-visibility。移除根因是浏览器渲染 bug
            // (06bbd6b486),且本容器是全局工作区、无法圈定只给消息列表用;长会话渲染成本
            // 已由消息列表窗口化挂载承接(chat/windowing.ts:阈值 60 + 挂载上限 120,窗口外
            // 的行根本不挂载,浏览器无屏外内容可跳,两案收益重叠)。
            //
            // 2026-10-22 立 flex 列:main 只有 flex-1(computed height 仍是 auto),
            // 子页面的 h-full 百分比会解析成 auto ⇒ 想要"填满工作区 + 内部滚动"的页面
            // 实际被内容撑高、改由 main 整页滚动(监控大屏左侧导航与工具栏就是这样被滚走的)。
            // 改成 flex 列后,页面根用 `flex-1 min-h-0` 即可拿到确定高度;其余页面作为
            // flex item 仍按内容高度伸展,不受影响。
            // 2026-12-28 补:overflow-x-hidden 强制封住横向漂移(overflow-y-auto 单独存在时 CSS 会把
            // overflow-x 计算为 auto,任意超宽元素都能让整个工作区左右滑动/被裁);宽表格/代码块各页面
            // 必须自己包 overflow-x-auto 内层滚动,不得把整张工作区页面撑宽。
            className="no-scrollbar flex min-h-0 flex-1 flex-col overflow-x-hidden overflow-y-auto data-[workspace-has-frame]:overflow-y-hidden"
          >
            {/* 2026-08-01 全局错误通知条:从顶部滑下,常驻直到用户关闭
              (用户需求:internet server error 这种错误提示应该从页面上面滑下来,常驻直到错误解决) */}
            <GlobalErrorBanner />
            <GenAppWorkspaceHost />
            <FamilyNavBar />
            <WorkspaceErrorBoundary resetKey={pathname}>{children}</WorkspaceErrorBoundary>
          </main>
        </div>
        {/* 连通性浮层:覆盖层形态(顶部滑下胶囊),必须挂在滚动容器与工作区卡片之外,
          否则会随 main 的滚动/裁剪关系漂移;与 RN FloatBox 同为固定覆盖层。 */}
        <ConnectivityBanner />
      </div>
    </WorkspacePortalScope>
  )
}

// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
