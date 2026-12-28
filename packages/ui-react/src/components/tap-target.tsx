// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * TapTarget — 无外观可点层(2026-12-11 立)。
 *
 * 与 RN/共享屏的 `Tappable` 对位:那个只管"按下去有反馈",这个只管
 * "键盘聚焦看得见、禁用点不动、表单里不会误提交"。两端同一个抽象,不是两套说法。
 *
 * 为什么需要它(现读成因):
 *   `Button` 有视觉档位(size/variant),`IconButton` 是 32×32 图标外观,`CloseButton` 是关闭外观;
 *   而「整行可点项 / 拖拽柄 / 卡片本体可点 / 自定义容器可点」这些**没有外观**的可点层,此前只能写裸
 *   `<button>` 再逐字手抄 focus 环 —— 全仓为此手抄了 **280 行、209 个文件**(同一串类名)。
 *   要换一次聚焦环观感就得改 280 处,这是"按钮不统一"最贵的一笔债。
 *
 * 契约(刻意收窄):
 *   - **不注入任何尺寸、颜色、圆角、display** —— className 原样透传 ⇒ 换用它时视觉零变化;
 *   - 只注入统一行为:焦点环(`FOCUS_RING_CLASS` 单源)、禁用语义、`type="button"` 默认值;
 *   - 有外观的按钮仍用 `Button` / `IconButton` / `CloseButton`,不要拿本组件当"万能按钮"用。
 *   - **什么叫"写成了按钮"(门 343 `TAPTARGET_AS_BUTTON` 就这么判,存量只报数、新增即红)**:
 *     行内布局(`inline-flex`/`flex`) **同时**带左右内边距(`px-*`)、圆角(`rounded-*`)、
 *     并且有实底(`bg-` 且非 transparent)或描边(`border`)—— 这些齐备就是一颗自己画的按钮。
 *     整块卡片/整行/上传区(带 `p-3` 以上、`text-left`、`w-full`)与固定尺寸图标方块(`h-N w-N`)
 *     不算,那几类正是本组件存在的理由。
 *
 * 用法:
 *   <TapTarget className="flex h-9 w-full items-center gap-2 rounded-md px-2" onClick={f}>…</TapTarget>
 *   需要 Link / Radix 触发器形态时加 `asChild`。
 */
import * as React from 'react'
import { Slot } from '@radix-ui/react-slot'
import { FOCUS_RING_CLASS } from '@ihui/design-tokens'
import { cn } from '../lib/utils'

export interface TapTargetProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  /** 把样式与行为交给唯一子元素(Link / Radix Trigger),与 Button 的 asChild 同义 */
  asChild?: boolean
}

export const TapTarget = React.forwardRef<HTMLButtonElement, TapTargetProps>(
  ({ className, type = 'button', asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : 'button'
    return (
      <Comp
        ref={ref}
        {...(asChild ? {} : { type })}
        className={cn(
          FOCUS_RING_CLASS,
          'disabled:pointer-events-none disabled:opacity-50',
          className,
        )}
        {...props}
      />
    )
  },
)
TapTarget.displayName = 'TapTarget'
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠