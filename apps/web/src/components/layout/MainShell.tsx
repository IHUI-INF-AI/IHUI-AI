// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { Building2, Newspaper, ShoppingBag, Sparkles, User, Users } from 'lucide-react'
import { useAuthStore } from '@/stores/auth'
import { useAiPanelStore } from '@/stores/ai-panel'
import { GlobalErrorBanner } from '@/components/common/GlobalErrorBanner'
import { ConnectivityBanner } from '@/components/layout/ConnectivityBanner'
import { GenAppWorkspaceHost } from '@/gen-app/workspace-host'
import { FamilyNavBar } from '@/components/layout/FamilyNavBar'
import { Button } from '@ihui/ui-react'

/**
 * MainShell — (main) 路由组的工作区卡片容器(2026-07-30 第十四次修订:精简)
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
/**
 * 手机底栏五项(2026-12-09 三端统一):AI应用 / 社区 / 公司 / 资讯 / 我的。
 * 与 nav-data.ts 的 NAV_GROUPS.mainNav 同源语义(桌面四格 + 账户行「我的」;
 * 手机把「我的」放回底栏第五格),广场保留页面与 /plaza 深链,不占底栏槽位。
 */
const MOBILE_MAIN_TABS = [
  { href: '/agents', labelKey: 'market', shortKey: 'market', icon: ShoppingBag },
  { href: '/community', labelKey: 'aiHome', shortKey: 'aiHome', icon: Users },
  { href: '/company', labelKey: 'company', shortKey: 'company', icon: Building2 },
  { href: '/news', labelKey: 'news', shortKey: 'news', icon: Newspaper },
  { href: '/user/profile', labelKey: 'mine', shortKey: 'mine', icon: User },
] as const

function isTabActive(pathname: string, href: string) {
  // 广场是社区内二级页签(页面与 /plaza 深链保留),手机底栏不单列槽位;
  // 停留在广场时把「社区」点亮,避免出现五个标签全灰的错觉。
  const roots = href === '/community' ? ['/community', '/plaza'] : [href]
  return roots.some((root) => pathname === root || pathname.startsWith(`${root}/`))
}

type MobileTab = (typeof MOBILE_MAIN_TABS)[number]

function MobileTabLink({
  item,
  label,
  active,
}: {
  item: MobileTab
  label: string
  active: boolean
}) {
  const Icon = item.icon
  return (
    <Link
      href={item.href}
      aria-current={active ? 'page' : undefined}
      className={
        'flex min-h-12 min-w-0 flex-col items-center justify-center gap-0.5 rounded-lg px-1 py-1.5 text-label transition-colors ' +
        (active
          ? 'bg-secondary text-foreground font-medium'
          : 'text-muted-foreground hover:bg-secondary/60 hover:text-foreground')
      }
    >
      <Icon className="h-5 w-5 shrink-0" />
      <span className="max-w-full truncate">{label}</span>
    </Link>
  )
}

/**
 * MobileMainTabBar — 手机端五个主标签(2026-12-04 修报告 P1-15)。
 *
 * 小程序与 RN 都有底部 5 tab,Web 手机端此前只能从抽屉进,三端导航范式不一致。
 * 这里复用同一组路由/词条,但不把整份 nav-data 拉进关键路径。
 * 用普通布局流而不是 fixed:底栏占 56px,工作区卡片随之收缩,不会压住页面内容,
 * 也不需要处理安全区/滚动穿透;≥640 交给桌面侧栏,底栏隐藏。
 */
function MobileMainTabBar() {
  const t = useTranslations('nav')
  const pathname = usePathname()
  const items = MOBILE_MAIN_TABS

  return (
    <nav
      aria-label={t('mainNav')}
      data-testid="mobile-tab-bar"
      className="border-stroke-default bg-shell-panel mt-2 grid shrink-0 grid-cols-6 gap-0.5 rounded-xl border p-0.5 min-[640px]:hidden"
    >
      {items.map((item, index) => (
        <React.Fragment key={item.href}>
          <MobileTabLink
            item={item}
            label={t(item.shortKey)}
            active={isTabActive(pathname, item.href)}
          />
          {/* P2-10(2026-12-04): AI 助手收进底栏中间,不再用压住卡片/底栏的固定悬浮球。
              桌面端仍保留可拖拽 FAB;手机端 FAB 已隐藏,唯一入口即此按钮。 */}
          {index === 2 && (
            <Button
              variant="bare"
              type="button"
              onClick={() => useAiPanelStore.getState().openPanel()}
              aria-label="AI 助手"
              data-testid="mobile-ai-button"
              className="h-auto text-primary hover:bg-secondary/60 flex min-h-12 min-w-0 flex-col items-center justify-center gap-0.5 rounded-md px-1 py-1.5 text-label transition-colors"
            >
              <Sparkles className="h-5 w-5 shrink-0" />
              <span className="max-w-full truncate">AI</span>
            </Button>
          )}
        </React.Fragment>
      ))}
    </nav>
  )
}

export function MainShell({ children }: { children: React.ReactNode }) {
  // 显式订阅以触发 (main) 路由组的认证态变化(2026-07-30:从原顶栏副作用保留)
  useAuthStore((s) => s.isAuthenticated)

  // 2026-11-10 根治「右侧工作区向上偏移」(用户实拍定位):
  // main 是全站唯一持久滚动容器(overflow-y-auto),TagsView/侧栏切换路由时它不重建,
  // 上一页的 scrollTop 会原样带到新页面 → 新页面顶部内容(返回区/标题)被顶出可视区,
  // 看起来就是"工作区整体向上偏移"。Next.js 的 scrollRestoration 只管 window 滚动,
  // 管不到这个自定义容器,所以必须在 pathname 变化时绘制前归零。
  // 用 useLayoutEffect(同 TabBar 先例):在浏览器绘制前复位,避免旧偏移闪一帧。
  const pathname = usePathname()
  const mainRef = React.useRef<HTMLElement | null>(null)
  React.useLayoutEffect(() => {
    const el = mainRef.current
    if (el && el.scrollTop !== 0) el.scrollTop = 0
  }, [pathname])

  return (
    // 外层 wrapper:底部 + 右侧各 8px 间距(与 GlobalTopBar 顶部 8px + 左右 8px 互补,
    // 共同构成 work-area 周围的 8px 视觉缓冲)。
    // 顶部间距由 GlobalTopBar 内部 pt-2 提供(统一管理,与 8 方向 resize 区域避让对齐)。
    // 左侧间距由 AISidePanel 容器 mr-1.5 (6px) 提供(打开态=面板右边缘到卡片左边缘 6px;
    // 关闭态=width=0 + mr-1.5 = 6px 占位),此处不再加 pl-2 避免叠加导致 14px 错乱。
    //
    // pl-[var(--topbar-content-left)](2026-08-01 立;2026-12-03 三档归零):
    // 该变量历史上是 46px —— 手机(<640px)顶栏第 0 个元素是汉堡按钮(mobileMenu),
    // 占 ml-1.5(6)+w-9(36)+gap-1(4)=46px,把搜索按钮挤到 left=46,本 pl 让卡片对齐搜索按钮。
    // 但 2026-11-29 起手机侧栏改为常驻 60px 图标条(不再整条隐藏),60+46=106 让卡片左侧
    // 多出一条 46px 竖向空白(2026-12-03 用户实报)。同一形态在 640-1023px 早已因"汉堡纯多余
    // + 46px 大空隙"归零,手机档属漏网 ⇒ 现在三档一律 0(见 globals.css 同名变量注释)。
    //
    // ⚠️ 变量值来源:
    // - SSR 首屏:globals.css :root 硬编码 0px
    // - JS 执行后:GlobalTopBar 的 ResizeObserver 动态测量,<640px 按 0 写,
    //   ≥640px 写搜索按钮实际 left(桌面本来就 0)。详见 GlobalTopBar.tsx useEffect。
    // 2026-12-04 修(报告 P1-12):<640 仍按 46px 让位,390 屏只剩 336px。手机端改成固定 8px
    // 外边距(与右侧 pr-2 对称),不再为顶栏汉堡按钮让出 46px;≥640 仍走动态测量。
    // 注意:项目 sm 断点实际是 375px(不是默认 640),所以这里必须写 min-[640px],否则 390 屏仍命中。
    <div className="flex min-h-0 flex-1 flex-col pb-2 pr-2 pl-2 min-[640px]:pl-[var(--topbar-content-left)] cursor-default">
      {/* 工作区卡片:仅包含 main 内容
          - bg-shell-panel rounded-xl 保持卡片视觉
          - flex-1 + min-h-0 填充剩余高度
          - overflow-hidden 裁剪子元素溢出 + 保持圆角不被覆盖
          - cursor-default:覆盖外层(工作区内是默认光标) */}
      <div
        className="bg-shell-panel relative flex min-h-0 flex-1 flex-col overflow-hidden rounded-xl cursor-default"
        data-workspace-card
      >
        <main
          ref={mainRef}
          id="main"
          tabIndex={-1}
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
          className="no-scrollbar flex min-h-0 flex-1 flex-col overflow-y-auto"
        >
          {/* 2026-08-01 全局错误通知条:从顶部滑下,常驻直到用户关闭
              (用户需求:internet server error 这种错误提示应该从页面上面滑下来,常驻直到错误解决) */}
          <GlobalErrorBanner />
          <GenAppWorkspaceHost />
          <FamilyNavBar />
          {children}
        </main>
      </div>
      <MobileMainTabBar />
      {/* 连通性浮层:覆盖层形态(顶部滑下胶囊),必须挂在滚动容器与工作区卡片之外,
          否则会随 main 的滚动/裁剪关系漂移;与 RN FloatBox 同为固定覆盖层。 */}
      <ConnectivityBanner />
    </div>
  )
}

// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
