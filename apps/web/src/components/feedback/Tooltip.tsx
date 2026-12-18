// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import * as TooltipPrimitive from '@radix-ui/react-tooltip'
import { cn } from '@/lib/utils'
// 2026-11-16 立:浮层与视口边缘的统一安全间距(单一源)
import { FLOATING_VIEWPORT_PADDING_PX } from '@ihui/shared/ui/floating-layer-spec'

interface TooltipProps {
  content: React.ReactNode
  children: React.ReactElement
  side?: 'top' | 'right' | 'bottom' | 'left'
  align?: 'start' | 'center' | 'end'
  delayDuration?: number
  className?: string
}

export function TooltipProvider({ children }: { children: React.ReactNode }) {
  return <TooltipPrimitive.Provider delayDuration={300}>{children}</TooltipPrimitive.Provider>
}

export function Tooltip({
  content,
  children,
  side = 'top',
  align = 'center',
  delayDuration,
  className,
}: TooltipProps) {
  const tipId = React.useId()
  return (
    <TooltipPrimitive.Root delayDuration={delayDuration}>
      {/* suppressHydrationWarning(2026-07-19 根因修复):
          Radix UI 内部 TooltipPrimitive.Trigger 会再生成一个自己的 useId 作为 aria-describedby 指向 TooltipContent。
          当同一个 Sidebar 在桌面/移动两个 aside 树内各渲染一次 TooltipProvider 时,useId 的 SSR/CSR 序号会发生漂移:
            SSR: 桌面 aside 树先调用 useId → _R_8vbabmiplb_,移动 aside 后调用 → _R_13td9eqplb_
            CSR (hydration): React 调和器按组件实例顺序重新算 useId → 序号可能反转
          结果就是 Radix 注入的 aria-describedby 在 SSR/CSR 字节级不一致,React 报 hydration mismatch warning。
          该属性是 Radix 内部 a11y 增强,不影响功能,只在这一行压制 hydration 检查即可彻底根除 warning。 */}
      <TooltipPrimitive.Trigger asChild aria-describedby={tipId}>
        {React.cloneElement(children, {
          suppressHydrationWarning: true,
        } as React.HTMLAttributes<HTMLElement>)}
      </TooltipPrimitive.Trigger>
      <TooltipPrimitive.Portal>
        <TooltipPrimitive.Content
          id={tipId}
          role="tooltip"
          // 2026-11-04:Radix 会在内容外再包一层 div[data-radix-popper-content-wrapper],
          // 只给内容加 pointer-events-none 拦不住那层包装(CI 实测点击仍被 wrapper 吞)。
          // 该标记让 globals.css 精确定位"含提示气泡的 wrapper"并关掉其指针事件。
          data-ihui-tooltip=""
          side={side}
          align={align}
          sideOffset={4}
          // 2026-11-16 立:与视口边缘留统一安全间距(单一源),否则贴左/贴右边缘时 left 直接为 0
          collisionPadding={FLOATING_VIEWPORT_PADDING_PX}
          className={cn(
            // 不带 overflow-hidden:Radix 把 Arrow 包在 translateY(100%) 的外溢 wrapper 里,
            // 裁剪会把箭头整枚切掉。同源的 package/ui-react 已在 batch-7 实证并修复(8801 现网 7/7
            // 悬停样本箭头落在气泡盒外被判裁,气泡与目标之间留一段空白、相邻图标看不出指哪一个)。
            // pointer-events-none(2026-11-04):提示气泡纯展示、不承载交互;缺省 pointer-events
            // 会让悬停出现的 tooltip 盖住被指向的按钮,吞掉用户的真实点击 —— CI 实测
            // ai-panel-env-info 的「查看完整信息」按钮即被 <div role="tooltip"> 拦截 60s。
            'pointer-events-none z-popover rounded-md border border-line-container-strong bg-popover px-2 py-1 text-label text-popover-foreground shadow-elevation-md',
            'data-[state=delayed-open]:animate-in data-[state=delayed-open]:fade-in-0 data-[state=delayed-open]:zoom-in-95 duration-(--duration-unified) ease-unified',
            className,
          )}
        >
          {content}
          <TooltipPrimitive.Arrow className="fill-popover" />
        </TooltipPrimitive.Content>
      </TooltipPrimitive.Portal>
    </TooltipPrimitive.Root>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
