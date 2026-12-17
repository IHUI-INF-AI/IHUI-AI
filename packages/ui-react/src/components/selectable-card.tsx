// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * SelectableCard —— 「可选中卡片」的统一基座(2026-12-13 立)。
 *
 * 为什么需要它:Web 端有 20 处裸 `<button>` 其实是**卡片式选择器**(整块可点、竖向图标+文字、
 * 或左对齐多行内容),它们既不是按钮(不该套 Button 的固定高度档),也不是 chip
 * (chip 是单行小片),于是每处都自己拼外观 —— 同一种「主题选择卡」在两个页面里
 * 用了两套选中色。`selectable-chip.tsx` 的注释里早就写了「卡片式切换属卡片选择」,
 * 但那条只是指南、没有组件,现在把这条指南落成组件。
 *
 * 与 Button / SelectableChip 的分界(三者不可互换):
 *  - Button:单行动作,有固定高度档(h-7..h-10),外观由 variant 决定;
 *  - SelectableChip:单行可选项,靠 padding 撑高,与文本同排;
 *  - SelectableCard:整块可点区,内部可以是图标+文字、也可以是多行段落。
 *    高度由内容决定,基座不设 h-*,只给圆角/描边/内边距。
 *
 * `aria-pressed` 由基座保证 —— 调用方不再有机会漏标(与 SelectableChip 同一契约)。
 * 刻意**不用** `role="radio"`:radio 语义按 WAI-ARIA 要求方向键漫游与 roving tabindex,
 * 只加 role 不实现键盘行为是半吊子 ARIA,读屏器会承诺一个不存在的交互。
 * 需要真正的单选组行为时,应引入 Radix 的 RadioGroup,而不是在这里贴一个 role 了事。
 *
 * 两档选中外观对应两种真实场景(同笔各有消费方):
 *  - `accent` 品牌强调:选中取品牌深描边 + 主色 5% 底 + 主色文字。主题/语言/路由这类
 *    「卡片墙」用它(消费方:ThemeCard、preferences 主题与语言、expert-route、fold-policy)。
 *  - `outline` 与 SelectableChip 的 outline 档同源:选中取 stroke-selected 描边 + 主色 10% 底。
 *    价格档位/状态筛选这类「数据卡」用它(消费方:vip/credits、media-tasks 统计卡)。
 *
 * 布局三档:
 *  - `column` 竖排居中(图标在上、文字在下),主题墙;
 *  - `row`    横排(图标+文字),语言/路由这类短文案;
 *  - `block`  块级自然流(text-left),内部是多行段落或统计数字。
 */

import * as React from 'react'
import { cva, type VariantProps } from 'class-variance-authority'

import { cn } from '../lib/utils'

const cardVariants = cva(
  [
    // 描边色必须显式给：Tailwind 的 `border` 只管宽度，不写颜色会落到 currentColor，
    // 选中时文字变主色，边框会跟着变成主色 —— 看起来像"整卡高亮"，与本意不符。
    'cursor-pointer rounded-md border border-stroke-default p-3 transition-colors',
    'focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-stroke-focus',
    'disabled:pointer-events-none disabled:opacity-50',
  ].join(' '),
  {
    variants: {
      layout: {
        column: 'flex flex-col items-center gap-2 text-center',
        row: 'flex items-center gap-2',
        block: 'block text-left',
      },
      variant: {
        accent: '',
        outline: '',
        ring: '',
      },
      selected: {
        true: '',
        false: '',
      },
    },
    compoundVariants: [
      {
        variant: 'accent',
        selected: true,
        class: 'border-stroke-selected bg-primary/5 text-primary',
      },
      { variant: 'accent', selected: false, class: 'hover:bg-accent hover:text-accent-foreground' },
      {
        variant: 'outline',
        selected: true,
        class: 'border-stroke-selected bg-primary/10 text-primary',
      },
      {
        variant: 'outline',
        selected: false,
        class: 'hover:border-stroke-strong hover:bg-muted/40',
      },
      // ring:选中时不改 border 颜色,而是在外面叠一圈 1px outline。
      // 为什么需要这一档:卡片 border 是 1px,选中若把 border 换成强调色再变粗成 2px,
      // 整卡会比邻居多占 1px、一行卡片里出现错位。outline 不占布局,是 AGENTS §4
      // 「状态不改宽,仅强调容器允许 2px」唯一合规的「加粗」写法。
      // 原写法 `outline-border` 是旧别名,这里改用角色正名 `outline-stroke-default`(同值)。
      {
        variant: 'ring',
        selected: true,
        class: 'outline outline-1 outline-stroke-default bg-primary/5 text-foreground',
      },
      { variant: 'ring', selected: false, class: 'border-stroke-default hover:bg-accent' },
    ],
    defaultVariants: { layout: 'block', variant: 'accent', selected: false },
  },
)

export interface SelectableCardProps
  extends
    Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, 'type'>,
    Omit<VariantProps<typeof cardVariants>, 'selected'> {
  /** 是否选中。基座据此设置外观与 `aria-pressed`,调用方不需要也不应该自己再写 aria-pressed。 */
  selected: boolean
}

export function SelectableCard({
  selected,
  layout,
  variant,
  className,
  children,
  ...props
}: SelectableCardProps) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      data-state={selected ? 'on' : 'off'}
      className={cn(cardVariants({ layout, variant, selected }), className)}
      {...props}
    >
      {children}
    </button>
  )
}

export { cardVariants as selectableCardVariants }
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
