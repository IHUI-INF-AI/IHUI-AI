// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { cn } from '@/lib/utils'

/**
 * CenteredText — 文字视觉居中标记组件(单一机制)
 *
 * 用法:把需要视觉居中的文字 span 替换为 `<CenteredText>...</CenteredText>`。
 * 本组件**不再写任何位移样式**,只输出 `data-text-vcenter` 标记;
 * 位移统一由 `tokens.css` 的 `[data-text-vcenter]` 规则用 **translate 属性** 提供。
 *
 * 为什么不能写 transform(2026-12-15 根治):
 *   按钮/链接的全局规则 `button > span` 已经用 `translate` 下推 0.3px(12px 为 0.7px);
 *   旧版本再叠加 `transform: translateY(0.3px)`,同一元素出现 0.3+0.7=1.0px 双重位移,
 *   表现为"文字在按钮/徽章里偏下 1px"。translate 与 transform 是两个独立属性,浏览器
 *   不会互斥覆盖,只有统一到 translate 才能保证全仓单次生效。
 *
 * 适用场景:
 *  - flex h-* items-center 行内布局(父级有固定高度才有视觉中心)
 *  - icon(任意 SVG) + 中文文字
 *  - 非语义容器(div/li)里需要显式 opt-in 的文字
 *
 * 不适用场景:
 *  - 父级无固定高度(没有视觉中心)
 *  - 纯文字 + 纯文字(偏差相互抵消)
 *
 * 全局规则与标记规则都只改 `translate`;同一元素被两条规则同时命中时后者覆盖前者,
 * 数值不会相加。门 350 会拦住任何重新引入 transform 的写法。
 *
 * @example
 *   <div className="flex h-9 items-center gap-2">
 *     <Icon className="h-4 w-4" />
 *     <CenteredText>我的学习</CenteredText>
 *   </div>
 */
export interface CenteredTextProps extends React.HTMLAttributes<HTMLSpanElement> {
  /** 是否输出居中标记(默认 true)。设为 false 仅用于显式覆盖全局规则。 */
  enabled?: boolean
}

export const CenteredText = React.forwardRef<HTMLSpanElement, CenteredTextProps>(
  function CenteredText({ enabled = true, className, style, children, ...props }, ref) {
    if (!enabled) {
      return (
        <span ref={ref} className={className} style={style} {...props}>
          {children}
        </span>
      )
    }
    return (
      <span
        ref={ref}
        data-text-vcenter=""
        className={cn('inline-block', className)}
        style={style}
        {...props}
      >
        {children}
      </span>
    )
  },
)
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
