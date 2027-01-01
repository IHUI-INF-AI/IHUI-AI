// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { useNavigateWithProgress } from '@/stores/navigation'
import { useTranslations } from 'next-intl'
import { cn } from '@/lib/utils'
import {
  ICON_BTN_36_WRAPPER,
  SIDEBAR_ARROW_NUDGE_LEFT,
  SIDEBAR_ARROW_NUDGE_RIGHT,
  SIDEBAR_TOGGLE_BTN_CLASS,
} from '@/lib/nav-styles'
import {
  TapTarget, Button, ThemeLogo } from '@ihui/ui-react'
import { useDesktop } from '@/hooks/use-desktop'
import { makeWindowDragHandler } from '@/lib/window-drag'
import { Tooltip } from '@/components/feedback'
import { rnRadius } from '@ihui/design-tokens'

interface SidebarHeaderProps {
  variant: 'desktop' | 'mobile'
  collapsed: boolean
  onToggleCollapse?: () => void
  onCloseMobile?: () => void
  /**
   * 展开/收回按钮是否渲染（全断点默认 true）。
   * 窄视口(<1024px)下 Sidebar 的 effectiveCollapsed 恒 true(视口强制折叠)，
   * 按钮仍在侧栏头部（60px 图标条内 logo 下方）：点击由 Sidebar.handleToggleCollapse
   * 转成 onOpenMobile 打开完整抽屉。顶栏汉堡已移除，收回/打开按钮只此一处，
   * 不再重复（守住 2026-12-03「最上面那个按钮重复了」的修正）。
   */
  canToggle?: boolean
  /**
   * 抽屉打开时抑制「展开」提示气泡（2026-12-27 修复气泡浮在抽屉内容上错位）。
   * 窄视口点击展开按钮打开抽屉后，触发按钮仍在 DOM 中但已被抽屉盖住；
   * 指针未离开/Radix 延迟计时刚到时气泡会 Portal 到顶层压在抽屉第一行上。
   * 由 Sidebar 传入 mobileOpen，抽屉打开即关闭该 Tooltip（空内容走单源 Tooltip 的不挂载分支）。
   */
  suppressToggleTooltip?: boolean
  /**
   * 侧栏被拖到 120–135px 的紧凑宽度：保留品牌 logo 原宽 80px，只把收回按钮
   * 收成 24px 宽的窄槽，让按钮留在右侧 8px 内边距内且不再把 logo 挤小/挤靠边。
   */
  narrow?: boolean
}

/**
 * 自定义侧边栏折叠/展开图标:大圆角面板(外框) + 左侧实心竖条(面板边) + 方向箭头。
 * open=false → 箭头朝左(收起);open=true → 箭头朝右(展开)。
 *
 * 2026-10-18 美化(用户点名「还有这个箭头」),改前 → 改后:
 *  ① 左侧竖条 2px 细线(与外框同重,顶到 y=8/16 像根钉在框里的针)
 *     ⇒ 改为 2.5 宽圆头实心条、上下内收到 8.5/15.5。缩到 20px 时它就成了一枚
 *       圆角实心竖条(≈2.1×8px),读起来是"面板的左侧边"而不是"一根分隔线";
 *       与外框留出 2.4 的呼吸间距,不再顶住框。
 *  ② 箭头 3×6、两态各写一条 d 且重心不同(切态时箭头会轻微"跳一下")
 *     ⇒ 改为两态共用同一几何、仅方向镜像的 3.5×7 对称折角,竖直严格居中于 y=12,
 *       切态时箭头位置恒定,只有方向翻转 —— 视觉上是"转向"而不是"挪动"。
 *  ③ 箭头整体右移 0.75(13.75→17.25),与左侧竖条之间留出 5 的间距,
 *     避免"箭头贴在竖条上"的拥挤感(改前间距 6.5 但箭头偏左,右侧空 4 更显不均)。
 *  ④ 外框描边 2 → 1.75:24 viewBox 缩到 20px 后,2 的描边占 10% 偏重;
 *     1.75 降到 8.75%,与导航项 20px 图标的观感更接近,箭头也用同重在三层里最轻。
 *     三层重量分工:竖条 2.5(面) > 外框 1.75(框) = 箭头 1.75(细节),
 *     一眼先看到"面板边",再看方向。
 *
 * hover 微位移(位移量见 SIDEBAR_ARROW_NUDGE_*)由按钮上的 group/toggle 驱动,
 * 只位移本 svg 内的 <g>:svg 恒 20×20、按钮恒 36×36,位移不参与布局,
 * 因此不影响 sidebar-visual / sidebar-height-verify 里任何一条盒子断言。
 */
function PanelLeftRounded({
  open = false,
  nudge,
  ...props
}: React.SVGProps<SVGSVGElement> & { open?: boolean; nudge?: string }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...props}
    >
      {/* 外框:面板 */}
      <rect width="18" height="18" x="3" y="3" rx={rnRadius.md} />
      {/* 左侧竖条:面板边(比外框重一号 + 圆头内收,读成"实心条") */}
      <path d="M7.5 8.5v7" strokeWidth="2.5" />
      {/* 方向箭头:两态同几何、仅镜像,转向时不位移 */}
      <g className={nudge}>
        {open ? <path d="m13.75 8.5 3.5 3.5-3.5 3.5" /> : <path d="m17.25 8.5-3.5 3.5 3.5 3.5" />}
      </g>
    </svg>
  )
}

/**
 * 侧边栏顶部:Logo + 折叠/展开按钮(桌面端)或 Logo + 关闭按钮(移动端抽屉)。
 * 桌面端 logo 按下即拖拽窗口(Tauri decorations:false 无边框窗口)。
 */
export function SidebarHeader({
  variant,
  collapsed,
  onToggleCollapse,
  onCloseMobile,
  canToggle = true,
  suppressToggleTooltip = false,
  narrow = false,
}: SidebarHeaderProps) {
  const t = useTranslations('nav')
  const tc = useTranslations('common')
  const navigate = useNavigateWithProgress()
  const { isDesktop } = useDesktop()

  // 桌面端 sidebar header 按下即拖拽窗口(Tauri decorations:false 无边框窗口;
  // 2026-09-21 用户要求"直接点击就可以拖拽,不需要长按",实现见 lib/window-drag.ts)。
  // 拖拽面 = 整条 header 含 logo(用户习惯抓 logo 拖窗口,旧实现即如此);排除折叠/展开
  // Button 等真控件,避免 Tauri 原生拖拽循环吞掉它们的 click(曾致"展开按钮点了没反应")。
  // logo 的"点一下跳首页"由位移阈值保护:无位移 → 不启动拖拽 → click 照常派发。
  const handleLogoMouseDown = makeWindowDragHandler(isDesktop)

  if (variant === 'mobile') {
    /**
     * 移动端 drawer header:Logo + 关闭按钮。
     * 与 desktopHeader 分离,移动关闭按钮仅出现在移动 drawer 中,
     * 防止移动端桌面 sidebar 中出现无用的 X 关闭按钮(点击调用 onCloseMobile 但 drawer 未打开)。
     */
    return (
      <div
        className={cn(
          // 2026-12-27 回归修复：旧实现给左侧留了 48px 缩进，本是为避让当年 GlobalShell 悬浮在
          // 抽屉左上角的拉出/收回按钮；按钮已归位到左侧侧边栏头部且被抽屉盖住，这段缩进
          // 成了纯空洞：160px 抽屉里 logo 被推到 x=48 且挤窄到 64px，左半截像没渲染。
          // 与桌面展开态同用 px-2：logo 回到 x=8，恢复 80px 原宽，右侧关闭按钮照旧贴右。
          'flex h-[44px] shrink-0 items-center justify-between gap-1 px-2 pt-2 pb-0 mx-0',
          // 品牌区与下方导航之间不再画发丝分隔线(AGENTS.md §4 禁分割线);分层由本行 px-2
          // 与下方导航区自身的间距承担。
        )}
      >
        <div className="min-w-0 flex-1">
          <ThemeLogo
            clickable
            // 2026-12-27 隐性修复：抽屉先以 -translate-x-full 在屏幕外懒挂载，lazy 图片在
            // Chrome 里不会随 translate 滑入启动请求（线上实测 naturalWidth=0、logo 整块空白）。
            // 抽屉只在首次打开时挂载，eager 不会增加首屏开销，能保证滑入即显示。
            loading="eager"
            width={80}
            height={26}
            className="h-[26px] max-h-[26px] w-auto max-w-full cursor-pointer transition-opacity hover:opacity-75"
            // 2026-09-05 修复:点击 logo 跳首页的同时收起抽屉(原实现跳转后抽屉仍开着,
            // 用户感知"点了没反应")
            onClick={() => {
              onCloseMobile?.()
              navigate('/')
            }}
          />
        </div>
        {/* 2026-07-31 第十八次微调(用户反馈"X 关闭按钮也不是 web 端那个,为什么要单独额外又配置图标"):
            - 改用 nav-styles.ts 共享的 TOPBAR_BTN_BASE + TOPBAR_BTN_W9,跟 GlobalTopBar
              的搜索/Plus/chevron/窗口控制 4 类按钮字节级一致(同 bg-card / hover:bg-accent / rounded-md / focus-visible:bg-accent)
            - 去掉之前单独加的 `border border-line-container` 和 `hover:text-foreground` —— web 顶栏的
              4 类按钮都没 border,移动端"凭空多出边框"是视觉不一致的根因
            - icon h-3.5 w-3.5 (14px) 跟顶栏窗口控制 X (h-3.5 w-3.5) + Plus (h-3.5 w-3.5) 完全统一,
              不再单独配 h-4 w-4 (16px) 跟顶栏不一致
            - h-9 w-9 通过 TOPBAR_BTN_W9 自动应用(原 h-9 w-9 也对,TOPBAR_BTN_BASE 是 h-full,
              移动端 wrapper 没 h-9 父容器,所以在移动端实例上加 h-9 让按钮自身 36×36,跟桌面端 h-9
              父容器 + h-full 子元素等价)
            - 跟顶栏按钮共用 base 后,改一处生效所有同源按钮,杜绝"漏改"漂移 */}
        {/* 2026-09-21 修复:36×36 定尺寸 wrapper(原生 div,Button 守门豁免)。
            TOPBAR_BTN_BASE 内置 h-full,直接放在 h-[44px] header 里会被拉成 36×44 长方形;
            wrapper 提供确定高度后 h-full 正确解析为 36px。ml-auto/shrink-0 随之上移到 wrapper。 */}
        <div className={cn(ICON_BTN_36_WRAPPER, 'ml-auto')}>
          <Button
            variant="icon-muted"
            size="icon-lg"
            onClick={onCloseMobile}
            className={cn(SIDEBAR_TOGGLE_BTN_CLASS)}
            aria-label={tc('close')}
            data-autofocus=""
          >
            {/* 2026-09-05:图标 14px→20px(h-5 w-5),与桌面端折叠按钮 2026-08-01 用户要求"图标加大"对齐,
                移动端触屏更易辨识/命中 */}
            <PanelLeftRounded className="h-5 w-5" nudge={SIDEBAR_ARROW_NUDGE_LEFT} />
          </Button>
        </div>
      </div>
    )
  }

  /**
   * 折叠态 header(2026-09-07 重做):方形 logo + 展开按钮竖排。
   * 此前折叠态只渲染折叠按钮且按钮带 hidden min-[1024px]:flex,在 640-1023px
   * 视口强制折叠区间按钮被 display:none,logo 也被 CSS 隐藏 → header 整块空白(用户反馈红框)。
   * 现在:36×36 方形 logo(/images/logo.png,同 EmptyState 图)+ 20px 展开按钮竖排,
   * 60px 条内水平居中,点击 logo 跳首页(与展开态长 logo 行为一致)。
   */
  if (collapsed) {
    return (
      // eslint-disable-next-line jsx-a11y/no-static-element-interactions -- 同展开态:Tauri 窗口按下即拖拽
      <TapTarget asChild><div
        className={cn(
          // 与展开态同源:品牌区与下方导航之间不再画发丝分隔线(AGENTS.md §4 禁分割线)。
          // 折叠态 header 高度仍由内容撑开(36+4+36 + pt/pb);原先那条 border 只加 1px 且落在
          // 盒模型内,去掉后内容区从 43px 回到 44px,按钮 36px 依旧居中,
          // 「拉出按钮与用户行无重叠」那条守门不受影响(两者分处上下、间距以整屏计)。
          // 2026-12-31 间距收口:pb-1 → pb-0(契约 ⑬ 本已要求 pt-2 pb-0)。旧 pb-1 与 nav pt-1 叠成
          // 8px,是全侧栏唯一一处非 4px 的行边界;去掉后展开按钮底到首个菜单项 4px,与其余行距同档。
          'flex shrink-0 flex-col items-center gap-1 px-1 pt-2 pb-0 mx-0',
          isDesktop && 'cursor-move',
        )}
        onMouseDown={handleLogoMouseDown}
      >
        {/* 方形品牌logo:36×36 原样显示。2026-11-03 换用 36px 变体 /images/logo-36.png
            (1,758B,原 512px 源图 53,954B;本槽位固定 36×36,变体在此尺寸下与原图等效)。
            原 /images/logo.png 保留不删(EmptyState 56px、distribution 64px、OG/manifest
            512px 等更大槽位仍在用,全局覆盖会降质)。
            2026-09-21 用户要求去掉遮罩容器圆角:该 PNG 自身已是 22% 圆角 + 四角透明的成品图
            (2534px 上约 558px 半径,缩到 36px ≈ 8px),再套 rounded-xl(12px)比图自身更圆,
            会把黑底四角切出缺口露出底色。
            2026-09-22 与展开态统一:改用 span[role=button] 而非 <button> —— 共享拖拽路径
            makeWindowDragHandler 按 INTERACTIVE_SELECTOR 排除 button,但 data-window-drag
            显式 opt-in 可由本层接管;img 置 pointer-events-none,拖窗与点击都落在本层。 */}
        <TapTarget asChild><span
          role="button"
          tabIndex={0}
          aria-label="IHUI AI"
          data-window-drag
          onClick={() => navigate('/')}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault()
              navigate('/')
            }
          }}
          className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center transition-opacity hover:opacity-80 focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-line-focus [&_img]:pointer-events-none"
        >
          {/* eslint-disable-next-line @next/next/no-img-element -- 与 EmptyState/ThemeLogo 同源,img 保证 SSR 一致 */}
          <img
            src="/images/logo-36.png"
            alt=""
            width={36}
            height={36}
            draggable={false}
            className="h-9 w-9 select-none object-contain"
          />
        </span></TapTarget>
        {/* 2026-09-21 修复(用户反馈"拉出按钮跟+号重合 + 按钮变长方形"):
            TOPBAR_BTN_BASE 内置 h-full,折叠态 header 是 flex-col 自动高度,循环百分比解析
            被 Chrome 一次性解析成 60px 高 → 按钮变 36×60 长方形并压住下方 + 新建任务按钮。
            h-full 需要"确定高度"父容器才成立:包一层 36×36 定尺寸 wrapper(原生 div,
            Button 守门豁免),按钮 h-full/w-9 在其中正确解析为 36×36 正方形。 */}
        {/* 注意:整条按钮类不得再挂 hidden min-[1024px]:flex —— 640-1023px 视口强制折叠时按钮必须可见 */}
        {canToggle && (
          <div className={ICON_BTN_36_WRAPPER}>
            <Tooltip content={suppressToggleTooltip ? '' : t('expand')} side="right">
              <Button
                variant="icon-muted"
                size="icon-lg"
                onClick={onToggleCollapse}
                className={cn(SIDEBAR_TOGGLE_BTN_CLASS)}
                aria-label={t('expand')}
                data-sidebar-toggle=""
              >
                <PanelLeftRounded open className="h-5 w-5" nudge={SIDEBAR_ARROW_NUDGE_RIGHT} />
              </Button>
            </Tooltip>
          </div>
        )}
      </div></TapTarget>
    )
  }

  /**
   * 展开态 header(折叠态已在上方独立分支提前返回):
   * Logo + 折叠按钮,仅在展开态渲染(≥1024px 桌面,或用户未折叠时)。
   */
  return (
    // eslint-disable-next-line jsx-a11y/no-static-element-interactions -- 桌面端 Tauri 窗口按下即拖拽(鼠标专属交互,无法用键盘拖拽窗口);键盘用户通过内部折叠 Button + logo 点击提供等价交互
    <TapTarget asChild><div
      // data-sidebar-header-expanded:标记展开态 header,globals.css 平板区间(640-1023px)
      // 用它在 hydration 前隐藏 80px 长 logo 并居中折叠按钮 —— SSR 输出展开态 HTML,
      // 该区间 CSS 已强制 aside 60px,长 logo 会与折叠按钮重叠(2026-09-09 修复)。
      // hydration 后 React 切到折叠态分支(方形 logo + 展开按钮),此标记不再存在。
      data-sidebar-header-expanded
      className={cn(
        // header 高 44px(保持不变,新建任务按钮位置不动)。
        // 2026-10-23:原先靠 `border-b border-line-divider` 把品牌区与下方导航分层,AGENTS.md §4 禁分割线,
        // 已摘掉那 1px —— 内容区由 43px 回到 44px,下面这条算式(44-8-0=36)才与代码一致;
        // 分层改由下方导航区自身的间距承担。
        // pt-2 pb-0 + items-center:content-box = 44-8-0 = 36px(从 y=8 到 y=44),
        // 折叠按钮(36px)填满 content-box,logo(26px)在 content-box 内居中,
        // 两者中心都在 y=26,与 GlobalTopBar 按钮中心(pt-2+h-9/2=26)垂直对齐(2026-07-30 用户反馈)。
        // gap-1(4px)下 logo(固定 80) + gap(4) + 按钮(36) = 120px,需要侧栏 ≥136px。
        // 2026-12-31 收窄到 140(可拖到 120):窄于 136px 时不缩 logo(李总明确否决缩小/左偏方案),
        // 改用 gap-0 + 24px 按钮窄槽:120 宽下 8 + 80 + 0 + 24 + 8 = 120,logo 与 140 宽时逐像素同位,
        // 按钮右缘留在 112px、右侧仍有 8px 内边距。
        'flex h-[44px] shrink-0 items-center justify-between gap-1 px-2 pt-2 pb-0 mx-0 transition-[padding] duration-200',
        narrow && 'gap-0',
        // 桌面端按下即可拖拽窗口,显示 move 光标提示;非桌面端不加(避免误导)。
        isDesktop && 'cursor-move',
      )}
      onMouseDown={handleLogoMouseDown}
    >
      {/* data-sidebar-logo:标识侧边栏长 logo(旧版 CSS 在 640-1023px 隐藏;
          2026-09-07 起该区间走折叠态分支渲染方形 logo,此 span 仅展开态存在) */}
      <TapTarget asChild><span
        data-sidebar-logo
        data-sidebar-expanded-only
        // 2026-12-30:已移除 data-tauri-drag-region(其原生模态拖拽循环会堵住主线程
        // IPC,使"双击顶部最大化"失效);这里用 data-window-drag 显式加入共享拖拽路径
        // makeWindowDragHandler(首次位移 >3px 才 startWindowDrag),点击与双击都不被吞。
        // img 置 pointer-events-none,让按下落到本 span;点击语义随之上移到本层。
        data-window-drag
        role="button"
        tabIndex={0}
        aria-label="IHUI AI"
        onDragStart={(e) => {
          if (isDesktop) e.preventDefault()
        }}
        onClick={() => navigate('/')}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault()
            navigate('/')
          }
        }}
        className="flex w-[80px] shrink-0 cursor-pointer [&_img]:pointer-events-none"
      >
        <ThemeLogo
          clickable
          width={80}
          height={26}
          // 2026-10-18 美化:75 → 80。原 25% 的透明度落差在纯白 logo 上会造成"闪一下"的
          // 观感(尤其深色模式白图),80% 保留可感知的可点提示,又不把品牌图压灰。
          className="h-[26px] w-auto max-w-[80px] flex-shrink-0 transition-opacity hover:opacity-80"
        />
      </span></TapTarget>
      {/* 2026-12-27 折叠兜底:展开态专属的收起按钮整块打 data-sidebar-expanded-only,
          水合前(窄视口或桌面预水合折叠态)整块隐藏,不再悬在 60px 条外压住 AI 面板标题。
          className="contents" 保持父级 flex 布局与改前一致(不新增盒模型)。 */}
      <span data-sidebar-expanded-only className="contents">
        <Tooltip content={t('collapse')} side="right">
          <Button
            variant="icon-muted"
            size="icon-lg"
            onClick={onToggleCollapse}
            // 2026-07-31 立:桌面端折叠按钮改用 TOPBAR_BTN_BASE + TOPBAR_BTN_W9 共享样式,
            // 跟移动端关闭按钮 / 顶栏 Plus 按钮同源(bg-card + hover:bg-accent + text-foreground/80)
            // 统一按钮风格,杜绝"桌面端用 hover:bg-foreground/20 / 移动端用 hover:bg-accent"风格漂移
            // h-9 显式覆盖 TOPBAR_BTN_BASE 的 h-full(父容器 h-[44px] 用 h-full 会撑到 44px,跟其他元素不对齐)
            // 2026-08-01 立:用户要求收起按钮默认无背景容器色,用 bg-transparent 覆盖 bg-card。
            // 2026-08-01 立:用户要求"右上角的拉出缩回按钮图标加大,容器大小别变":
            // - 容器 h-9 w-9 (36×36) 保持不变(跟顶栏其他按钮同尺寸)
            // - 图标从 h-3.5 w-3.5 (14px) 加大到 h-5 w-5 (20px),更显眼易点击
            // - 追加 [&>svg]:!h-5 [&>svg]:!w-5 覆盖 TOPBAR_BTN_BASE 末尾的 [&>svg]:!h-3.5 [&>svg]:!w-3.5
            //   (tailwind-merge 同 specificity 后定义胜出,确保 20px 生效)
            // 2026-12-31 窄宽例外:120–135px 时只收窄横向槽位到 24px(w-6,受鼠标点击/键盘可达),
            // 图标仍 20px,保证 80px logo 原样不被挤小;≥136px 仍为 36×36。
            // 2026-09-07:去掉 hidden min-[1024px]:flex —— 展开态 header 只在侧边栏可见时渲染,
            // 按钮恒 flex(旧规则曾在 640-1023px 把按钮藏成空白)
            className={cn(SIDEBAR_TOGGLE_BTN_CLASS, narrow && 'w-6')}
            aria-label={t('collapse')}
            data-sidebar-toggle=""
          >
            {/* 图标 20px (h-5 w-5),2026-08-01 用户要求加大 */}
            <PanelLeftRounded className="h-5 w-5" nudge={SIDEBAR_ARROW_NUDGE_LEFT} />
          </Button>
        </Tooltip>
      </span>
    </div></TapTarget>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
