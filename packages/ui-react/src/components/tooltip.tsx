// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import * as TooltipPrimitive from '@radix-ui/react-tooltip'
import { STROKE_WIDTH } from '@ihui/design-tokens'
import { cn } from '../lib/utils'
import { useWorkspacePopperBoundary } from '../lib/workspace-portal'
import {
  TOOLTIP_GAP_PX,
  TOOLTIP_MOTION_DURATION_MS,
  TOOLTIP_MOTION_TRAVEL_PX,
  TOOLTIP_PADDING_X_PX,
  TOOLTIP_PADDING_Y_PX,
  TOOLTIP_RADIUS_TIER,
  TOOLTIP_SHADOW_TIER,
  TOOLTIP_TEXT_TIER,
} from '@ihui/shared/ui/tooltip-spec'
// 2026-11-16 立:浮层与视口边缘的统一安全间距(单一源),禁止调用点写裸数字
import { FLOATING_VIEWPORT_PADDING_PX } from '@ihui/shared/ui/floating-layer-spec'

/**
 * 平台专属项(不下沉 tooltip-spec,两端允许不同形,逐条登记):
 *  - `z-popover` / Portal:web 的层叠与传送通道,RN 走 Modal 全屏层,没有 z-index;
 *  - `Arrow`(Radix TooltipPrimitive.Arrow + 统一带描边箭头字形):仅 web,RN 端无箭头件 ——
 *    这也是 RN 原先把 gap 抬到 8 的来历(无箭头时用距离代替视觉补位),裁定见 spec 的 GAP_PX;
 *  - `animate-in` / `data-[state=closed]:` / `data-[side=…]:`:仅 web,RN 进出场走 Animated(JS 通道);
 *    2026-12-19 起时长/位移/缩放统一取自 tooltip-spec 的 TOOLTIP_MOTION_*,两端观感同源;
 *  - hover/focus 触发:web 通道,RN 是长按 300ms(触发机制按规则6 不下沉);
 *  - `overflow-hidden` / 裸 `border`:web 的裁剪与边框承载(RN 需显式 `border-line-container` 给边框色);
 *  - 类名字面量:必须留在本文件 —— Tailwind 只扫本仓 ui-react 源,spec 文件不在扫描面内,
 *    拼串产不出规则;且必须是标准类,调用方的 className 覆盖才能经 cn 正常生效。
 *  ⇒ 取值档一律取自 tooltip-spec,本文件只做"档 → 本端承载类"的映射。
 *
 * 2026-12-19 李总定规「提示窗全项目只允许一套样式」收口:
 *  - 本文件是 Web 端唯一实现(同时也是全端 tooltip-spec 的 web 薄壳);
 *  - apps/web/src/components/feedback/Tooltip.tsx 只做转出(历史 400+ 处导入不搬家);
 *  - 特殊定位的提示气泡(拓扑图/进度条等)必须复用 TOOLTIP_SURFACE_CLASS,禁止另写外观;
 *  - 守门 scripts/check-tooltip-single-source.mjs。
 *  - `Tooltip` 同时吃两种调用形态:常用单行 `<Tooltip content="..."><触发件/></Tooltip>`
 *    与 Radix 原语四件套 `<Tooltip><TooltipTrigger/><TooltipContent/></Tooltip>`(共用同一套样式)。
 */
const RADIUS_CLASS: Record<typeof TOOLTIP_RADIUS_TIER, string> = { md: 'rounded-md' }
const PADDING_X_CLASS: Record<number, string> = { 12: 'px-3' }
const PADDING_Y_CLASS: Record<number, string> = { 6: 'py-1.5' }
const TEXT_CLASS: Record<typeof TOOLTIP_TEXT_TIER, string> = { xs: 'text-xs' }
const SHADOW_CLASS: Record<typeof TOOLTIP_SHADOW_TIER, string> = { md: 'shadow-elevation-md' }

/**
 * 提示气泡的统一表面骨架(描边/底色/文字色/圆角/投影)。
 * 图片卡等富内容需要自定义内边距时只复用这一串,保持与文字气泡的边界、圆角和投影完全同档。
 */
const TOOLTIP_SURFACE_CHROME_CLASS = cn(
  'border border-line-container-strong bg-popover text-popover-foreground',
  RADIUS_CLASS[TOOLTIP_RADIUS_TIER],
  SHADOW_CLASS[TOOLTIP_SHADOW_TIER],
)

/**
 * 提示气泡的统一外观(自全端 tooltip-spec 的取值档映射来的承载类)。
 * 自带外观的 TooltipContent 与需要自绘定位的提示气泡(如 SVG 拓扑图节点、进度条)共用这一串,
 * 保证全站气泡的描边/底色/圆角/内边距/字号/投影完全一致。
 */
const TOOLTIP_SURFACE_CLASS = cn(
  TOOLTIP_SURFACE_CHROME_CLASS,
  PADDING_X_CLASS[TOOLTIP_PADDING_X_PX],
  PADDING_Y_CLASS[TOOLTIP_PADDING_Y_PX],
  TEXT_CLASS[TOOLTIP_TEXT_TIER],
)

/**
 * 提示气泡箭头:全站唯一字形(2026-12-31 李总定规「箭头的描边要和气泡一致、衔接无缝」)。
 * 旧实现只有 fill-popover 没有描边,气泡却有 border-line-container-strong,箭头和气泡接缝处
 * 轮廓断开、投影/描边不一致。这里统一成两段 path:
 *  - fill:把三角形根部向气泡内多铺 1.5px,盖掉根部那一段气泡描边,避免接缝出现一道竖线;
 *  - stroke:只描两条斜边(不描底边),线宽/颜色与气泡边框同源,底边端点落在气泡描边中心线上,
 *    所以在上下左右四个方向都天然接成一条连续轮廓。
 * 外框固定 10×5(viewBox 30×10),Radix Arrow 与 AutoTooltipLayer 自绘气泡共用这一枚组件。
 */
const TOOLTIP_ARROW_FILL_PATH = 'M0 -3 H30 V0 L15 10 L0 0 Z'
const TOOLTIP_ARROW_STROKE_PATH = 'M0 -1 L15 10 L30 -1'

const TooltipArrowGlyph = React.forwardRef<SVGSVGElement, React.SVGProps<SVGSVGElement>>(
  function TooltipArrowGlyph({ className, ...props }, ref) {
    return (
      <svg
        ref={ref}
        aria-hidden="true"
        data-ihui-tooltip-arrow=""
        width={10}
        height={5}
        viewBox="0 0 30 10"
        preserveAspectRatio="none"
        {...props}
        className={cn('overflow-visible', className)}
      >
        <path className="fill-popover" d={TOOLTIP_ARROW_FILL_PATH} />
        <path
          className="fill-none stroke-line-container-strong"
          d={TOOLTIP_ARROW_STROKE_PATH}
          strokeWidth={STROKE_WIDTH.base}
          vectorEffect="non-scaling-stroke"
          strokeLinejoin="round"
        />
      </svg>
    )
  },
)
TooltipArrowGlyph.displayName = 'TooltipArrowGlyph'

/**
 * 提示气泡统一动效(2026-12-19 李总要求「有动画效果、项目统一」):
 *  - 进:淡入(0→1) + 轻微放大(95%→100%) + 从触发点方向滑入 4px;
 *  - 出:对称的淡出 + 缩回 + 反向滑出,由 Radix Presence 等 animationend 后才卸载;
 *  - 时长/位移只认 tooltip-spec 的 TOOLTIP_MOTION_*,缓动认项目统一 `--ease-unified`;
 *  - 不能用 `duration-(--duration-unified)` 或内联 style:前者只落到 transition-duration,
 *    后者会被 Radix Popper 的 `style={{ ...content.style, animation: undefined }}` 清掉
 *    (清 animation 简写会连带清掉 animation-duration/timing-function,实测回退成 150ms)。
 *    故用任意属性类并把 `animate-in` 重复两次抬高特异度(0,3,0),压过 animate-in/animate-out
 *    的 150ms,同时不用 !important,保证系统/应用「减弱动效」规则仍能强制降到 0.01ms。
 */
const MOTION_TRAVEL_CLASS: Record<number, string> = {
  [TOOLTIP_MOTION_TRAVEL_PX]:
    'data-[side=bottom]:slide-in-from-top-1 data-[side=left]:slide-in-from-right-1 data-[side=right]:slide-in-from-left-1 data-[side=top]:slide-in-from-bottom-1 data-[side=bottom]:slide-out-to-top-1 data-[side=left]:slide-out-to-right-1 data-[side=right]:slide-out-to-left-1 data-[side=top]:slide-out-to-bottom-1',
}
const MOTION_ANIMATION_CLASS: Record<number, string> = {
  [TOOLTIP_MOTION_DURATION_MS]:
    '[&.animate-in.animate-in]:[animation-duration:200ms] [&.animate-in.animate-in]:[animation-timing-function:var(--ease-unified)] [&.animate-out.animate-out]:[animation-duration:200ms] [&.animate-out.animate-out]:[animation-timing-function:var(--ease-unified)]',
}
const MOTION_HOVER_DURATION_CLASS: Record<number, string> = {
  [TOOLTIP_MOTION_DURATION_MS]: 'duration-200',
}
const TOOLTIP_MOTION_CLASS = cn(
  'animate-in fade-in-0 zoom-in-95',
  MOTION_ANIMATION_CLASS[TOOLTIP_MOTION_DURATION_MS] ?? '',
)
const TOOLTIP_HOVER_MOTION_CLASS = cn(
  'transition-[opacity,translate,scale] ease-unified',
  MOTION_HOVER_DURATION_CLASS[TOOLTIP_MOTION_DURATION_MS] ?? '',
)

/**
 * 标记当前树里是否已有 TooltipProvider。
 * 生产环境的根布局有 Provider;单测/独立渲染的组件树常常没有 —— Radix 的 Root 缺 Provider 会直接抛错,
 * 所以没有外层 Provider 时自动补一个本地 Provider(延迟仍走统一默认 300ms),组件不再挑渲染环境。
 */
const TooltipProviderPresenceContext = React.createContext(false)

/**
 * 全局 Provider:默认延迟 300ms(与旧 feedback 壳一致);调用点可传 delayDuration 覆盖。
 * 2026-12-30(悬停切换气泡不弹的根因修复):默认关闭 Radix 的「可悬停内容」宽限区
 * (disableHoverableContent)。根因:宽限区在离开触发件时把 provider 级
 * isPointerInTransitRef 置 true,要等 document 冒泡末端的 pointermove 出界才清;而触发件
 * 自己的 onPointerMove(React 根容器监听)先于它执行。指针从上一个按钮一次跳到下一个
 * 按钮时,落在新触发件上的第一下 pointermove 读到 transit=true 被吞(onTriggerEnter
 * 不执行),鼠标若就此停住就再没有第二次机会 —— 实测「展开→AI总管」单次跳转 2.5s
 * 不弹,再动 1px 立刻弹。我们的气泡内容本身是 pointer-events-none 的纯展示件,指针
 * 永远进不了内容,宽限区没有可保留的交互对象;关闭后 transit 标志恒为 false,进入新
 * 触发件的第一下移动就能触发。调用点显式传 disableHoverableContent={false} 可逐处覆写。
 */
function TooltipProvider({
  delayDuration = 300,
  disableHoverableContent = true,
  ...props
}: React.ComponentPropsWithoutRef<typeof TooltipPrimitive.Provider>) {
  return (
    <TooltipProviderPresenceContext.Provider value={true}>
      <TooltipPrimitive.Provider
        delayDuration={delayDuration}
        disableHoverableContent={disableHoverableContent}
        {...props}
      />
    </TooltipProviderPresenceContext.Provider>
  )
}

const TooltipTrigger = React.forwardRef<
  React.ElementRef<typeof TooltipPrimitive.Trigger>,
  React.ComponentPropsWithoutRef<typeof TooltipPrimitive.Trigger>
>((props, ref) => <TooltipPrimitive.Trigger ref={ref} data-unified-tooltip="true" {...props} />)
TooltipTrigger.displayName = TooltipPrimitive.Trigger.displayName

/**
 * 输入方式追踪:只有键盘 Tab 聚焦才允许「聚焦即展开」。
 * 指针/程序化聚焦(弹层打开自动聚焦首个按钮)不展开 —— 否则 Radix 提示图层会压在弹层之上,
 * 把第一次 Esc 吞掉只关提示、不关弹层,还会在弹层刚打开时莫名冒出一个气泡。
 */
let keyboardNavigation = false
let inputModalityBound = false
function bindInputModality() {
  if (inputModalityBound || typeof window === 'undefined') return
  inputModalityBound = true
  window.addEventListener(
    'keydown',
    (event) => {
      if (event.key === 'Tab') keyboardNavigation = true
    },
    true,
  )
  const reset = () => {
    keyboardNavigation = false
  }
  window.addEventListener('pointerdown', reset, true)
  window.addEventListener('mousedown', reset, true)
}

const TooltipContent = React.forwardRef<
  React.ElementRef<typeof TooltipPrimitive.Content>,
  React.ComponentPropsWithoutRef<typeof TooltipPrimitive.Content>
>(({ className, sideOffset = TOOLTIP_GAP_PX, style, ...props }, ref) => {
  // 2026-12-28:工作区内的提示气泡以工作区卡片为碰撞边界,靠近卡片边缘时翻转/内收不探出卡片
  // (仍挂 body 保持视口坐标系,不受卡片 transform 包含块影响)。
  const workspaceContainer = useWorkspacePopperBoundary()
  const workspaceMaxWidth = workspaceContainer
    ? Math.max(160, Math.min(384, workspaceContainer.clientWidth - 16))
    : undefined
  return (
    <TooltipPrimitive.Portal>
      <TooltipPrimitive.Content
        ref={ref}
        // 2026-11-04:Radix 会在内容外再包一层 div[data-radix-popper-content-wrapper],
        // 只给内容加 pointer-events-none 拦不住那层包装(CI 实测点击仍被 wrapper 吞)。
        // 该标记让 globals.css 精确定位"含提示气泡的 wrapper"并关掉其指针事件。
        data-ihui-tooltip=""
        sideOffset={sideOffset}
        data-workspace-origin={
          workspaceContainer
            ? workspaceContainer.hasAttribute('data-workspace-card')
              ? 'card'
              : 'panel'
            : undefined
        }
        {...(workspaceContainer ? { collisionBoundary: workspaceContainer } : {})}
        // 2026-11-16 立:与视口边缘留统一安全间距(单一源),否则贴左/贴右边缘时 left 直接为 0
        collisionPadding={FLOATING_VIEWPORT_PADDING_PX}
        className={cn(
          // 不带 overflow-hidden:Radix 把 Arrow 包在 translateY(100%) 的外溢 wrapper 里,
          // 裁剪会把箭头整枚切掉。本机无头实测 8801 现网构建:7/7 个悬停样本箭头落在
          // 气泡盒外被判裁(bottom 6 / right 1),气泡与目标之间留一段空白。
          // pointer-events-none(2026-11-04):提示气泡纯展示、不承载交互;缺省 pointer-events
          // 会让悬停出现的 tooltip 盖住被指向的按钮,吞掉用户的真实点击。
          'pointer-events-none z-popover',
          // 长路径 / 报错信息等无空格长串不能把气泡撑出视口:统一限宽并在气泡内换行。
          'max-w-[min(24rem,calc(100vw-2rem))] break-words',
          TOOLTIP_SURFACE_CLASS,
          TOOLTIP_MOTION_CLASS,
          'data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:zoom-out-95',
          MOTION_TRAVEL_CLASS[TOOLTIP_MOTION_TRAVEL_PX],
          className,
        )}
        {...props}
        style={workspaceMaxWidth ? { ...style, maxWidth: workspaceMaxWidth } : style}
      >
        {props.children}
        <TooltipPrimitive.Arrow asChild>
          <TooltipArrowGlyph />
        </TooltipPrimitive.Arrow>
      </TooltipPrimitive.Content>
    </TooltipPrimitive.Portal>
  )
})
TooltipContent.displayName = TooltipPrimitive.Content.displayName

interface TooltipWithContentProps {
  /** 气泡内容 */
  content: React.ReactNode
  /** 触发元素(必须能接收 ref) */
  children: React.ReactElement
  side?: 'top' | 'right' | 'bottom' | 'left'
  align?: 'start' | 'center' | 'end'
  delayDuration?: number
  className?: string
}

type TooltipRootProps = React.ComponentPropsWithoutRef<typeof TooltipPrimitive.Root>

/**
 * 常用单行形态(原 @/components/feedback 的 Tooltip API)。
 * 独立成件保证 useId 只在真正需要时调用(不破坏 Radix 原语形态的 hooks 顺序)。
 */
function TooltipWithContent({
  content,
  children,
  side = 'top',
  align = 'center',
  delayDuration,
  className,
}: TooltipWithContentProps) {
  const tipId = React.useId()
  const hasProvider = React.useContext(TooltipProviderPresenceContext)
  const [open, setOpen] = React.useState(false)
  const allowOpenRef = React.useRef(false)
  React.useEffect(() => {
    bindInputModality()
  }, [])
  const hasContent =
    content !== null && content !== undefined && content !== '' && content !== false
  const handleOpenChange = React.useCallback(
    (next: boolean) => {
      // 只拦截「非指针/非键盘导航」触发的展开(focus 自动聚焦);关闭永远放行。
      // 空内容抑制期（如抽屉打开时收起「展开」气泡）也必须拒绝展开，
      // 否则悬停会把内部 open 置回 true，内容恢复时旧气泡会立刻弹回。
      if (next && (!allowOpenRef.current || !hasContent)) return
      setOpen(next)
    },
    [hasContent],
  )
  React.useEffect(() => {
    if (hasContent) return
    // 2026-12-27 隐性残留修复:抽屉打开等场景把 content 置空时组件实例并未卸载,
    // 只提前 return children 会保留之前的 open=true;content 恢复瞬间 Root 会按旧 open
    // 直接弹回气泡。抑制期必须同步清掉展开态与放行标记,恢复后需重新悬停/聚焦才出现。
    allowOpenRef.current = false
    setOpen(false)
  }, [hasContent])
  // 2026-12-27 彻底根治关闭抽屉后焦点丢失：空内容不能提前 `return children`。
  // SidebarHeader 在抽屉打开时把 Tooltip content 置空来抑制气泡，若这里切换返回结构
  // （Root/Trigger → 裸子按钮），React 会把桌面侧栏的「展开」按钮整颗重挂载：
  //   ① 打开瞬间正在聚焦的触发按钮被卸载，focus trap 抓不到打开前焦点；
  //   ② 关闭时 content 恢复又重挂载，打开时缓存的还原目标变成 disconnected，焦点还原失败。
  // 因此无论有没有内容都走同一条 Root/Trigger 结构，只按条件挂载 TooltipContent，
  // 让触发按钮 DOM 节点在抑制期与恢复期始终是同一颗。
  const root = (
    <TooltipPrimitive.Root
      open={hasContent && open}
      onOpenChange={handleOpenChange}
      delayDuration={delayDuration}
    >
      {/* suppressHydrationWarning(2026-07-19 根因修复):
          Radix UI 内部 TooltipPrimitive.Trigger 会再生成一个自己的 useId 作为 aria-describedby 指向 TooltipContent。
          当同一个 Sidebar 在桌面/移动两个 aside 树内各渲染一次 TooltipProvider 时,useId 的 SSR/CSR 序号会发生漂移:
            SSR: 桌面 aside 树先调用 useId → _R_8vbabmiplb_,移动 aside 后调用 → _R_13td9eqplb_
            CSR (hydration): React 调和器按组件实例顺序重新算 useId → 序号可能反转
          结果就是 Radix 注入的 aria-describedby 在 SSR/CSR 字节级不一致,React 报 hydration mismatch warning。
          该属性是 Radix 内部 a11y 增强,不影响功能,只在这一行压制 hydration 检查即可彻底根除 warning。 */}
      <TooltipPrimitive.Trigger
        asChild
        aria-describedby={hasContent && open ? tipId : undefined}
        onPointerMove={() => {
          allowOpenRef.current = true
        }}
        onPointerLeave={() => {
          allowOpenRef.current = false
        }}
        onFocus={() => {
          allowOpenRef.current = keyboardNavigation
        }}
        onBlur={() => {
          allowOpenRef.current = false
        }}
      >
        {React.cloneElement(children, {
          suppressHydrationWarning: true,
          // 空内容时不占用统一提示标记，保留修复前行为：纯图标控件仍可由全局自动提示层兜底；
          // 只切属性不换结构，按钮 DOM 节点在抑制/恢复期始终是同一颗。
          ...(hasContent ? { 'data-unified-tooltip': 'true' } : {}),
        } as React.HTMLAttributes<HTMLElement>)}
      </TooltipPrimitive.Trigger>
      {hasContent ? (
        <TooltipContent id={tipId} role="tooltip" side={side} align={align} className={className}>
          {content}
        </TooltipContent>
      ) : null}
    </TooltipPrimitive.Root>
  )
  return hasProvider ? (
    root
  ) : (
    // 无外层 Provider 的本地兜底 Provider 同样关闭宽限区(理由见 TooltipProvider 注释)。
    <TooltipPrimitive.Provider
      delayDuration={delayDuration ?? 300}
      skipDelayDuration={0}
      disableHoverableContent
    >
      {root}
    </TooltipPrimitive.Provider>
  )
}

/**
 * Tooltip:两种调用形态共用同一实现与同一样式(Web 端唯一实现)。
 *  - `<Tooltip content="说明"><Button /></Tooltip>`:全仓绝大多数调用点用的单行形态;
 *  - `<Tooltip><TooltipTrigger asChild/><TooltipContent/></Tooltip>`:Radix 原语形态。
 */
function Tooltip(props: TooltipWithContentProps | TooltipRootProps): React.ReactElement {
  const hasProvider = React.useContext(TooltipProviderPresenceContext)
  if ('content' in props) return <TooltipWithContent {...props} />
  const root = <TooltipPrimitive.Root {...props} />
  return hasProvider ? (
    root
  ) : (
    <TooltipPrimitive.Provider delayDuration={300} skipDelayDuration={0} disableHoverableContent>
      {root}
    </TooltipPrimitive.Provider>
  )
}

/**
 * 全局自动提示层:兜住建制没手写 <Tooltip> 的纯图标控件与截断文本。
 *
 * 背景(2026-12-20 李总):全站仍有数百个带 aria-label 的纯图标按钮/链接/自定义容器没包 Tooltip,
 * 逐个调用点手写既漏又难防回潮。本层在文档级用事件委托统一补气泡:
 *  - 触发:悬停 300ms(与 Provider 默认一致)/键盘聚焦,离开、点击、滚动、Esc 立即收起;
 *  - 外观/动效/几何:直接复用本文件同一套 TOOLTIP_SURFACE_CLASS / TOOLTIP_MOTION_CLASS /
 *    TOOLTIP_MOTION_DURATION_MS / TOOLTIP_GAP_PX / FLOATING_VIEWPORT_PADDING_PX,不另写第二套皮肤;
 *  - 跳过已标记 data-unified-tooltip="true" 的 Radix Tooltip 触发件,杜绝双气泡;
 *  - 只给"纯图标交互控件(无可见文字、尺寸紧凑)"与"被 ellipsis/line-clamp 截断的文本"补提示,
 *    有可见文字的按钮不打扰;显式 data-tooltip="文案" 可覆盖文案,data-tooltip="false" 可关闭。
 */
const AUTO_TOOLTIP_DELAY_MS = 300
const AUTO_TOOLTIP_POINTER_OUT_GRACE_MS = 80
const AUTO_TOOLTIP_MAX_TEXT_LENGTH = 300
const AUTO_TOOLTIP_MAX_ANCHOR_WIDTH_PX = 240
const AUTO_TOOLTIP_MAX_ANCHOR_HEIGHT_PX = 120
const AUTO_TOOLTIP_INTERACTIVE_SELECTOR =
  'button, a, [role="button"], [role="link"], [role="menuitem"], [role="tab"], [role="checkbox"], [role="switch"], [role="radio"], [tabindex="0"], [aria-label]'

interface AutoTooltipCandidate {
  anchor: HTMLElement
  label: string
}

function collapseAutoTooltipText(value: string): string {
  return value.replace(/\s+/g, ' ').trim()
}

function clipAutoTooltipText(value: string): string {
  const text = collapseAutoTooltipText(value)
  if (!text || text.length > AUTO_TOOLTIP_MAX_TEXT_LENGTH) return ''
  return text
}

/** 元素自身可见文本(跳过 sr-only / aria-hidden / display:none / visibility:hidden) */
function visibleTextOf(element: Element): string {
  if (typeof window === 'undefined') return ''
  const raw = element.textContent
  if (!raw || !raw.trim()) return ''
  // 性能(2026-12-21 R63): 绝大多数控件没有隐藏文本节点,直接取 textContent,
  // 不再对每个文字节点做 TreeWalker + getComputedStyle(悬停时会反复强制样式计算)。
  if (!element.querySelector('.sr-only, [aria-hidden="true"], [hidden], script, style, noscript')) {
    return collapseAutoTooltipText(raw)
  }
  const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT)
  let text = ''
  let current = walker.nextNode()
  while (current) {
    const node = current as Text
    const parent = node.parentElement
    current = walker.nextNode()
    if (!parent) continue
    if (parent.closest('.sr-only, [aria-hidden="true"], [hidden], script, style, noscript'))
      continue
    const style = window.getComputedStyle(parent)
    if (style.display === 'none' || style.visibility === 'hidden' || style.opacity === '0') continue
    const chunk = collapseAutoTooltipText(node.nodeValue ?? '')
    if (chunk) text = text ? `${text} ${chunk}` : chunk
  }
  return text
}

/** 显式可访问名(aria-label / aria-labelledby)，不含可见文本回退 */
function explicitAriaLabelOf(element: Element): string {
  const ariaLabel = collapseAutoTooltipText(element.getAttribute('aria-label') ?? '')
  if (ariaLabel) return ariaLabel
  const labelledBy = element.getAttribute('aria-labelledby')
  if (labelledBy) {
    const text = labelledBy
      .split(/\s+/)
      .map((id) => document.getElementById(id)?.textContent ?? '')
      .join(' ')
    const collapsed = collapseAutoTooltipText(text)
    if (collapsed) return collapsed
  }
  return ''
}

/**
 * 纯图标控件没有显式 aria-label 时的兜底文案:按 lucide 图标类名映射到常见中文动作,
 * 让全站未手写可访问名的图标按钮也能出现统一提示(显式 aria-label / 可见文字始终优先)。
 */
const AUTO_TOOLTIP_ICON_LABELS: Record<string, string> = {
  send: '发送',
  trash: '删除',
  'trash-2': '删除',
  pencil: '编辑',
  edit: '编辑',
  'edit-2': '编辑',
  'edit-3': '编辑',
  'square-pen': '编辑',
  plus: '新增',
  'refresh-cw': '刷新',
  'refresh-ccw': '刷新',
  reply: '回复',
  search: '搜索',
  copy: '复制',
  x: '关闭',
  power: '切换启用状态',
  'chevron-left': '上一页',
  'chevron-right': '下一页',
  'chevron-up': '上一项',
  'chevron-down': '下一项',
  'arrow-left': '返回',
  'arrow-right': '前往',
  star: '收藏',
  eye: '预览',
  'eye-off': '隐藏',
  image: '查看图片',
  ellipsis: '更多',
  'more-horizontal': '更多',
  'more-vertical': '更多',
  settings: '设置',
  filter: '筛选',
  download: '下载',
  upload: '上传',
  'external-link': '在新窗口打开',
  check: '确认',
  'check-circle': '已完成',
  'circle-alert': '警告',
  'triangle-alert': '警告',
  info: '信息',
  'circle-help': '帮助',
  play: '开始',
  pause: '暂停',
  square: '停止',
  calendar: '日历',
  clock: '时间',
  link: '复制链接',
  folder: '文件夹',
  'folder-open': '打开文件夹',
  'file-text': '文件',
  user: '用户',
  users: '成员',
  bell: '通知',
  lock: '锁定',
  unlock: '解锁',
  save: '保存',
  'share-2': '分享',
  'maximize-2': '全屏',
  'minimize-2': '退出全屏',
  'zoom-in': '放大',
  'zoom-out': '缩小',
  'rotate-cw': '旋转',
  'rotate-ccw': '旋转',
  menu: '菜单',
  'grip-vertical': '拖动排序',
  pin: '置顶',
  tag: '标签',
  bookmark: '收藏',
  paperclip: '附件',
  mic: '语音输入',
  'volume-2': '音量',
  'volume-x': '静音',
  wifi: '网络',
  globe: '语言',
  code: '代码',
  terminal: '终端',
  bug: '调试',
  wrench: '工具',
  'sliders-horizontal': '调节',
  'layout-grid': '网格视图',
  list: '列表视图',
  'columns-2': '分栏视图',
  'book-open': '文档',
  'message-square': '消息',
}

/** 从控件内 lucide 图标的 class 推断提示文案;识别不到返回空串 */
function iconClassLabelOf(element: Element): string {
  const svg = element.matches('svg') ? element : element.querySelector('svg')
  if (!svg) return ''
  const className = svg.getAttribute('class') ?? ''
  for (const token of className.split(/\s+/)) {
    if (!token.startsWith('lucide-')) continue
    const label = AUTO_TOOLTIP_ICON_LABELS[token.slice('lucide-'.length)]
    if (label) return label
  }
  return ''
}

/** 给 sr-only / 图片 alt 等视觉隐藏但语义存在的文本兜底(交互控件的可访问名) */
function accessibleLabelOf(element: Element): string {
  const explicit = explicitAriaLabelOf(element)
  if (explicit) return explicit
  const visible = visibleTextOf(element)
  if (visible) return visible
  const imageAlt = collapseAutoTooltipText(
    element.querySelector('img[alt]')?.getAttribute('alt') ?? '',
  )
  if (imageAlt) return imageAlt
  const semanticText = collapseAutoTooltipText(element.textContent ?? '')
  if (semanticText) return semanticText
  return iconClassLabelOf(element)
}

/**
 * RN 共享屏在 Web 上把 emoji / 符号图标渲染成 1-2 个可见字符文本节点
 * (如「⋯」「×」「＋」)，它们本质仍是纯图标控件，应继续走 aria-label 提示。
 */
function isIconGlyphOnlyText(text: string): boolean {
  const compact = text.replace(/\s+/g, '')
  return compact.length > 0 && compact.length <= 4 && !/[A-Za-z0-9\u3400-\u9fff]/.test(compact)
}

/** 只有浏览器真的把文本省略号/多行截断画出来时才算截断(避免普通 overflow:hidden 误报) */
function isTruncatedTextElement(element: HTMLElement): boolean {
  if (typeof window === 'undefined') return false
  // 性能(2026-12-21 R63): 指针每进入一个元素,resolveAutoTooltip 会向上检查 8 层祖先。
  // 原实现每层都先读 innerText + getComputedStyle(强制布局/样式计算),悬停整页都卡。
  // 改为先看滚动尺寸是否真的超出盒子(绝大多数元素直接排除),再做计算样式判定;
  // 文本取出改用 textContent,避免 innerText 引起的二次布局。
  if (element.namespaceURI !== 'http://www.w3.org/1999/xhtml') return false
  if (element.clientWidth === 0 && element.clientHeight === 0) return false
  if (
    element.scrollWidth <= element.clientWidth + 1 &&
    element.scrollHeight <= element.clientHeight + 1
  ) {
    return false
  }
  const style = window.getComputedStyle(element)
  const lineClamp = style.getPropertyValue('-webkit-line-clamp')
  const hasEllipsis =
    style.textOverflow === 'ellipsis' || (lineClamp !== '' && lineClamp !== 'none')
  if (!hasEllipsis) return false
  return Boolean(collapseAutoTooltipText(element.textContent ?? ''))
}

function resolveAutoTooltip(target: EventTarget | null): AutoTooltipCandidate | null {
  if (typeof document === 'undefined' || !(target instanceof Element)) return null
  // 已有任意一套统一 Tooltip 接管(或本身是气泡内容)时一律不重复弹
  if (target.closest('[data-unified-tooltip="true"], [role="tooltip"], [data-ihui-tooltip]'))
    return null
  let node: HTMLElement | null = target instanceof HTMLElement ? target : target.parentElement
  let depth = 0
  while (node && node !== document.body && node !== document.documentElement && depth < 8) {
    if (node.hasAttribute('data-tooltip')) {
      const explicit = collapseAutoTooltipText(node.getAttribute('data-tooltip') ?? '')
      if (explicit === 'false') return null
      const label = clipAutoTooltipText(explicit || accessibleLabelOf(node))
      return label ? { anchor: node, label } : null
    }
    if (isTruncatedTextElement(node)) {
      const label = clipAutoTooltipText(visibleTextOf(node))
      if (label) return { anchor: node, label }
    }
    if (node.matches(AUTO_TOOLTIP_INTERACTIVE_SELECTOR)) {
      const rect = node.getBoundingClientRect()
      if (rect.width <= 0 || rect.height <= 0) return null
      // 大遮罩层(如弹层背景关闭按钮)不算紧凑容器,不补提示
      if (
        rect.width > AUTO_TOOLTIP_MAX_ANCHOR_WIDTH_PX ||
        rect.height > AUTO_TOOLTIP_MAX_ANCHOR_HEIGHT_PX
      )
        return null
      // 有可见文字读屏标签按钮不打扰;纯图标(含 sr-only / 图片 alt / 符号图标)才补
      const visible = visibleTextOf(node)
      if (visible) {
        if (!isIconGlyphOnlyText(visible)) return null
        const explicit = clipAutoTooltipText(explicitAriaLabelOf(node))
        if (!explicit || explicit === collapseAutoTooltipText(visible)) return null
        return { anchor: node, label: explicit }
      }
      const label = clipAutoTooltipText(accessibleLabelOf(node))
      return label ? { anchor: node, label } : null
    }
    node = node.parentElement
    depth += 1
  }
  // 超过层数上限仍要兜住上层显式 data-tooltip 容器(原生 title 兜底剥离后写在容器上)
  if (target instanceof Element) {
    const explicitAncestor = target.closest('[data-tooltip]')
    if (
      explicitAncestor &&
      explicitAncestor !== document.body &&
      explicitAncestor !== document.documentElement
    ) {
      const explicit = collapseAutoTooltipText(explicitAncestor.getAttribute('data-tooltip') ?? '')
      if (explicit === 'false') return null
      const label = clipAutoTooltipText(explicit || accessibleLabelOf(explicitAncestor))
      if (label) return { anchor: explicitAncestor as HTMLElement, label }
    }
  }
  return null
}

const SVG_NAMESPACE = 'http://www.w3.org/2000/svg'

function nativeTitleLabelOf(raw: string | null): string {
  const text = collapseAutoTooltipText(raw ?? '')
  if (!text) return ''
  if (text.length <= AUTO_TOOLTIP_MAX_TEXT_LENGTH) return text
  return `${text.slice(0, AUTO_TOOLTIP_MAX_TEXT_LENGTH - 1)}…`
}

/**
 * 原生 title 属性兜底剥离(2026-12-20 李总要求「彻底根治杜绝」):
 * 源码守门 18 只能拦仓内写法，第三方库、富文本 HTML、运行时 setAttribute 仍可能把 title 写进 DOM。
 * 这里在挂载时与 MutationObserver 回调里统一把 title 转为 data-tooltip 后移除，浏览器原生提示窗失去来源；
 * iframe 的 title 是无障碍名称，先迁到 aria-label 再移除，避免破坏读屏。
 */
function neutralizeNativeTitleAttribute(element: Element) {
  if (!element.hasAttribute('title')) return
  const label = nativeTitleLabelOf(element.getAttribute('title'))
  element.removeAttribute('title')
  if (!label) return
  if (element.tagName.toLowerCase() === 'iframe') {
    if (!element.hasAttribute('aria-label') && !element.hasAttribute('aria-labelledby')) {
      element.setAttribute('aria-label', label)
    }
    return
  }
  if (
    element.matches(`${AUTO_TOOLTIP_INTERACTIVE_SELECTOR}, input, select, textarea`) &&
    !explicitAriaLabelOf(element) &&
    !collapseAutoTooltipText(element.textContent ?? '') &&
    !collapseAutoTooltipText(element.querySelector('img[alt]')?.getAttribute('alt') ?? '')
  ) {
    element.setAttribute('aria-label', label)
  }
  if (!element.hasAttribute('data-tooltip')) {
    element.setAttribute('data-tooltip', label)
  }
}

function neutralizeSvgTitleElement(title: Element) {
  if (title.namespaceURI !== SVG_NAMESPACE) return
  const svg = title.closest('svg')
  const label = nativeTitleLabelOf(title.textContent)
  title.remove()
  if (!svg || !label || svg.hasAttribute('data-unified-tooltip')) return
  if (
    !svg.hasAttribute('aria-label') &&
    !svg.hasAttribute('aria-labelledby') &&
    svg.getAttribute('aria-hidden') !== 'true'
  ) {
    svg.setAttribute('aria-label', label)
  }
  const labeledAncestor = svg.parentElement?.closest(
    'button, a, [role="button"], [aria-label], [data-tooltip]',
  )
  if (!labeledAncestor && !svg.hasAttribute('data-tooltip')) {
    svg.setAttribute('data-tooltip', label)
  }
}

function neutralizeNativeTitlesIn(root: ParentNode) {
  if (root instanceof Element) {
    if (root.namespaceURI === SVG_NAMESPACE && root.tagName.toLowerCase() === 'title') {
      neutralizeSvgTitleElement(root)
      return
    }
    neutralizeNativeTitleAttribute(root)
  }
  root.querySelectorAll?.('[title], svg title').forEach((element) => {
    if (element.namespaceURI === SVG_NAMESPACE && element.tagName.toLowerCase() === 'title') {
      neutralizeSvgTitleElement(element)
    } else {
      neutralizeNativeTitleAttribute(element)
    }
  })
}

/**
 * 全局自动提示宿主(挂在根布局 TooltipProvider 内一次即可)。
 * 输出 role="tooltip" 但复用唯一实现的表面/动效常量与几何规格。
 */
function AutoTooltipLayer() {
  const tipId = React.useId()
  const [tip, setTip] = React.useState<AutoTooltipCandidate | null>(null)
  const [open, setOpen] = React.useState(false)
  const [position, setPosition] = React.useState<{
    top: number
    left: number
    side: 'top' | 'bottom'
    ready: boolean
    maxWidth: number | null
  }>({ top: 0, left: 0, side: 'top', ready: false, maxWidth: null })
  const layerRef = React.useRef<HTMLDivElement | null>(null)
  const openRef = React.useRef(false)
  const tipRef = React.useRef<AutoTooltipCandidate | null>(null)
  const pendingRef = React.useRef<AutoTooltipCandidate | null>(null)
  const showTimerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null)
  const hideTimerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null)
  const unmountTimerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null)
  const describedRef = React.useRef<{ el: HTMLElement; previous: string | null } | null>(null)

  React.useEffect(() => {
    if (typeof document === 'undefined') return
    const observer = new MutationObserver((mutations) => {
      for (const mutation of mutations) {
        if (mutation.type === 'attributes') {
          if (mutation.target instanceof Element) neutralizeNativeTitleAttribute(mutation.target)
          continue
        }
        if (mutation.type !== 'childList') continue
        for (const node of Array.from(mutation.addedNodes)) {
          if (node instanceof Element) neutralizeNativeTitlesIn(node)
        }
      }
    })
    neutralizeNativeTitlesIn(document)
    observer.observe(document.documentElement, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: ['title'],
    })
    return () => observer.disconnect()
  }, [])

  const restoreDescribedBy = React.useCallback(() => {
    const previous = describedRef.current
    if (!previous) return
    if (previous.previous === null) previous.el.removeAttribute('aria-describedby')
    else previous.el.setAttribute('aria-describedby', previous.previous)
    describedRef.current = null
  }, [])

  const applyTip = React.useCallback(
    (next: AutoTooltipCandidate | null) => {
      restoreDescribedBy()
      if (!next) {
        tipRef.current = null
        openRef.current = false
        setOpen(false)
        setTip(null)
        return
      }
      const previous = next.anchor.getAttribute('aria-describedby')
      next.anchor.setAttribute('aria-describedby', previous ? `${previous} ${tipId}` : tipId)
      describedRef.current = { el: next.anchor, previous }
      tipRef.current = next
      openRef.current = true
      setPosition({ top: 0, left: 0, side: 'top', ready: false, maxWidth: null })
      setTip(next)
      setOpen(true)
    },
    [restoreDescribedBy, tipId],
  )

  const hideTip = React.useCallback(
    (immediate = false) => {
      if (showTimerRef.current) {
        clearTimeout(showTimerRef.current)
        showTimerRef.current = null
      }
      pendingRef.current = null
      if (!tipRef.current) return
      openRef.current = false
      setOpen(false)
      if (unmountTimerRef.current) clearTimeout(unmountTimerRef.current)
      if (immediate) {
        applyTip(null)
        return
      }
      unmountTimerRef.current = setTimeout(() => {
        if (!openRef.current) applyTip(null)
      }, TOOLTIP_MOTION_DURATION_MS + 30)
    },
    [applyTip],
  )

  React.useEffect(() => {
    const clearHideTimer = () => {
      if (hideTimerRef.current) {
        clearTimeout(hideTimerRef.current)
        hideTimerRef.current = null
      }
    }
    const scheduleHide = () => {
      clearHideTimer()
      hideTimerRef.current = setTimeout(() => {
        hideTimerRef.current = null
        hideTip(false)
      }, AUTO_TOOLTIP_POINTER_OUT_GRACE_MS)
    }
    const onPointerOver = (event: PointerEvent) => {
      if (event.pointerType === 'touch') return
      clearHideTimer()
      const candidate = resolveAutoTooltip(event.target)
      if (!candidate) {
        if (pendingRef.current || tipRef.current) scheduleHide()
        return
      }
      if (tipRef.current?.anchor === candidate.anchor) {
        if (tipRef.current.label !== candidate.label) {
          tipRef.current = { anchor: candidate.anchor, label: candidate.label }
          setTip(tipRef.current)
        }
        return
      }
      if (pendingRef.current?.anchor === candidate.anchor) return
      if (showTimerRef.current) {
        clearTimeout(showTimerRef.current)
        showTimerRef.current = null
      }
      if (tipRef.current) hideTip(true)
      pendingRef.current = candidate
      showTimerRef.current = setTimeout(() => {
        showTimerRef.current = null
        const pending = pendingRef.current
        pendingRef.current = null
        if (!pending || !pending.anchor.isConnected) return
        applyTip(pending)
      }, AUTO_TOOLTIP_DELAY_MS)
    }
    const onPointerDown = () => hideTip(true)
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') hideTip(true)
    }
    const onFocusIn = (event: FocusEvent) => {
      const target = event.target
      if (!(target instanceof Element)) return
      try {
        if (!target.matches(':focus-visible')) return
      } catch {
        return
      }
      const candidate = resolveAutoTooltip(target)
      if (!candidate) return
      clearHideTimer()
      if (showTimerRef.current) {
        clearTimeout(showTimerRef.current)
        showTimerRef.current = null
      }
      pendingRef.current = null
      if (tipRef.current?.anchor !== candidate.anchor) applyTip(candidate)
    }
    const onFocusOut = (event: FocusEvent) => {
      const next = event.relatedTarget
      if (next instanceof Element && tipRef.current?.anchor.contains(next)) return
      hideTip(false)
    }
    const onScrollOrResize = () => hideTip(true)
    document.addEventListener('pointerover', onPointerOver, true)
    document.addEventListener('pointerdown', onPointerDown, true)
    document.addEventListener('keydown', onKeyDown, true)
    document.addEventListener('focusin', onFocusIn, true)
    document.addEventListener('focusout', onFocusOut, true)
    window.addEventListener('scroll', onScrollOrResize, true)
    window.addEventListener('resize', onScrollOrResize)
    window.addEventListener('blur', onScrollOrResize)
    return () => {
      clearHideTimer()
      if (showTimerRef.current) clearTimeout(showTimerRef.current)
      if (unmountTimerRef.current) clearTimeout(unmountTimerRef.current)
      document.removeEventListener('pointerover', onPointerOver, true)
      document.removeEventListener('pointerdown', onPointerDown, true)
      document.removeEventListener('keydown', onKeyDown, true)
      document.removeEventListener('focusin', onFocusIn, true)
      document.removeEventListener('focusout', onFocusOut, true)
      window.removeEventListener('scroll', onScrollOrResize, true)
      window.removeEventListener('resize', onScrollOrResize)
      window.removeEventListener('blur', onScrollOrResize)
      restoreDescribedBy()
    }
  }, [applyTip, hideTip, restoreDescribedBy])

  React.useLayoutEffect(() => {
    if (!tip || !open) return
    const element = layerRef.current
    if (!element) return
    const anchorRect = tip.anchor.getBoundingClientRect()
    const viewportWidth = window.innerWidth || document.documentElement.clientWidth
    const viewportHeight = window.innerHeight || document.documentElement.clientHeight
    const padding = FLOATING_VIEWPORT_PADDING_PX
    const gap = TOOLTIP_GAP_PX
    // 2026-12-28:锚点在工作区卡片内时,自动提示气泡的翻转/左右与上下边界都以卡片为准,
    // 否则靠近卡片左右缘触发的原生 title 提示仍按整窗居中,会探出工作区盖住 AI 面板/边缘。
    // 内置浏览器面板挂在 MainShell 之外,单独以面板根节点为边界(停靠/悬浮/全屏三态都不越出面板)。
    const cardEl =
      typeof tip.anchor.closest === 'function'
        ? (tip.anchor.closest('[data-workspace-card]') as HTMLElement | null)
        : null
    const panelEl =
      !cardEl && typeof tip.anchor.closest === 'function'
        ? (tip.anchor.closest('[data-testid="web-work-panel"]') as HTMLElement | null)
        : null
    const boundaryEl = cardEl ?? panelEl
    // 挂在 body 的下拉/选择/统一浮层内容本身带 data-workspace-origin(card|panel);
    // 其中再触发原生 title/data-tooltip 时,按来源类型回查对应卡片或内置浏览器面板边界。
    let originBoundaryEl: HTMLElement | null = null
    if (!boundaryEl && typeof tip.anchor.closest === 'function') {
      const originEl = tip.anchor.closest('[data-workspace-origin]')
      if (originEl && typeof document !== 'undefined') {
        originBoundaryEl = document.querySelector<HTMLElement>(
          originEl.getAttribute('data-workspace-origin') === 'panel'
            ? '[data-testid="web-work-panel"]'
            : '[data-workspace-card]',
        )
      }
    }
    const boundedEl = boundaryEl ?? originBoundaryEl
    const cardRect = boundedEl ? boundedEl.getBoundingClientRect() : null
    const useCardBounds = Boolean(cardRect && cardRect.width > 0 && cardRect.height > 0)
    const maxWidth = useCardBounds
      ? Math.max(120, Math.min(384, Math.floor((cardRect as DOMRect).width - padding * 2)))
      : null
    if (maxWidth !== null) element.style.maxWidth = `${maxWidth}px`
    else element.style.removeProperty('max-width')
    const bubbleRect = element.getBoundingClientRect()
    const boundLeft = useCardBounds ? (cardRect as DOMRect).left + padding : padding
    const boundRight = useCardBounds
      ? (cardRect as DOMRect).right - padding
      : viewportWidth - padding
    const boundTop = useCardBounds ? (cardRect as DOMRect).top + padding : padding
    const boundBottom = useCardBounds
      ? (cardRect as DOMRect).bottom - padding
      : viewportHeight - padding
    let side: 'top' | 'bottom' = 'top'
    let top = anchorRect.top - bubbleRect.height - gap
    if (top < boundTop) {
      side = 'bottom'
      top = anchorRect.bottom + gap
    }
    if (side === 'bottom' && top + bubbleRect.height > boundBottom) {
      top = Math.max(boundTop, boundBottom - bubbleRect.height)
    }
    top = Math.min(Math.max(top, boundTop), Math.max(boundTop, boundBottom - bubbleRect.height))
    const maxLeft = Math.max(boundLeft, boundRight - bubbleRect.width)
    const left = Math.min(
      Math.max(anchorRect.left + anchorRect.width / 2 - bubbleRect.width / 2, boundLeft),
      maxLeft,
    )
    setPosition({ top, left, side, ready: true, maxWidth })
  }, [tip, open])

  if (!tip) return null
  return (
    <div
      ref={layerRef}
      id={tipId}
      role="tooltip"
      data-ihui-auto-tooltip=""
      data-state={open ? 'open' : 'closed'}
      data-side={position.side}
      className={cn(
        'pointer-events-none fixed z-popover max-w-[min(24rem,calc(100vw-2rem))] break-words',
        TOOLTIP_SURFACE_CLASS,
        TOOLTIP_MOTION_CLASS,
        'data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:zoom-out-95',
        MOTION_TRAVEL_CLASS[TOOLTIP_MOTION_TRAVEL_PX],
      )}
      style={{
        top: position.top,
        left: position.left,
        maxWidth: position.maxWidth ?? undefined,
        visibility: position.ready ? 'visible' : 'hidden',
      }}
    >
      {tip.label}
      <TooltipArrowGlyph
        className={cn(
          'absolute left-1/2 -translate-x-1/2',
          position.side === 'top' ? 'top-full' : 'bottom-full rotate-180',
        )}
      />
    </div>
  )
}

export {
  Tooltip,
  TooltipTrigger,
  TooltipContent,
  TooltipProvider,
  AutoTooltipLayer,
  TOOLTIP_SURFACE_CLASS,
  TOOLTIP_SURFACE_CHROME_CLASS,
  TOOLTIP_MOTION_CLASS,
  TOOLTIP_HOVER_MOTION_CLASS,
}
export type { TooltipWithContentProps }
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
