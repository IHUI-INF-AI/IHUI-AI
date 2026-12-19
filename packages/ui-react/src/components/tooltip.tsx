// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import * as TooltipPrimitive from '@radix-ui/react-tooltip'
import { cn } from '../lib/utils'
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
 *  - `Arrow`(Radix TooltipPrimitive.Arrow + `fill-popover`):仅 web,RN 端无箭头件 ——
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

/** 全局 Provider:默认延迟 300ms(与旧 feedback 壳一致);调用点可传 delayDuration 覆盖。 */
function TooltipProvider({
  delayDuration = 300,
  ...props
}: React.ComponentPropsWithoutRef<typeof TooltipPrimitive.Provider>) {
  return (
    <TooltipProviderPresenceContext.Provider value={true}>
      <TooltipPrimitive.Provider delayDuration={delayDuration} {...props} />
    </TooltipProviderPresenceContext.Provider>
  )
}

const TooltipTrigger = TooltipPrimitive.Trigger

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
>(({ className, sideOffset = TOOLTIP_GAP_PX, ...props }, ref) => (
  <TooltipPrimitive.Portal>
    <TooltipPrimitive.Content
      ref={ref}
      // 2026-11-04:Radix 会在内容外再包一层 div[data-radix-popper-content-wrapper],
      // 只给内容加 pointer-events-none 拦不住那层包装(CI 实测点击仍被 wrapper 吞)。
      // 该标记让 globals.css 精确定位"含提示气泡的 wrapper"并关掉其指针事件。
      data-ihui-tooltip=""
      sideOffset={sideOffset}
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
    >
      {props.children}
      <TooltipPrimitive.Arrow className="fill-popover" />
    </TooltipPrimitive.Content>
  </TooltipPrimitive.Portal>
))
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
  const handleOpenChange = React.useCallback((next: boolean) => {
    // 只拦截「非指针/非键盘导航」触发的展开(focus 自动聚焦);关闭永远放行。
    if (next && !allowOpenRef.current) return
    setOpen(next)
  }, [])
  // 空内容(条件提示里的 undefined / 空串 / null / false)直接不挂气泡,避免悬停冒出空白小框。
  if (content === null || content === undefined || content === '' || content === false) {
    return children
  }
  const root = (
    <TooltipPrimitive.Root
      open={open}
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
        aria-describedby={open ? tipId : undefined}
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
        } as React.HTMLAttributes<HTMLElement>)}
      </TooltipPrimitive.Trigger>
      <TooltipContent id={tipId} role="tooltip" side={side} align={align} className={className}>
        {content}
      </TooltipContent>
    </TooltipPrimitive.Root>
  )
  return hasProvider ? (
    root
  ) : (
    <TooltipPrimitive.Provider delayDuration={delayDuration ?? 300} skipDelayDuration={0}>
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
    <TooltipPrimitive.Provider delayDuration={300} skipDelayDuration={0}>
      {root}
    </TooltipPrimitive.Provider>
  )
}

export {
  Tooltip,
  TooltipTrigger,
  TooltipContent,
  TooltipProvider,
  TOOLTIP_SURFACE_CLASS,
  TOOLTIP_SURFACE_CHROME_CLASS,
  TOOLTIP_MOTION_CLASS,
  TOOLTIP_HOVER_MOTION_CLASS,
}
export type { TooltipWithContentProps }
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
