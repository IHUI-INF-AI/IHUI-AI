// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import * as React from 'react'
import { cva, type VariantProps } from 'class-variance-authority'

import { cn } from '../lib/utils'

/**
 * SelectableChip —— 「可选中项」的统一基座(2026-12-12 立)。
 *
 * 为什么需要它:Web 端有 200 处按钮是「选中态换装」的写法(`cond ? 'A' : 'B'`),
 * 每一处都自己拼外观、自己决定要不要标 `aria-pressed`。结果是:
 *  - 外观各写一套,同一种「分段选择」在不同页面长得不一样;
 *  - 无障碍契约覆盖率只有两成,屏幕阅读器读不出「哪个被选中」。
 * 本组件把这两件事一次收进基座:**选中态由 `selected` 驱动,`aria-pressed` 由基座保证**,
 * 调用方不再有机会漏标。
 *
 * 两种外观对应两种真实的交互场景(不是两种皮肤,不可互串):
 *  - `outline` 描边强调:默认形态,选中靠描边加深 + 文字变主色。适合筛选项、天数/周期选择、视图切换。
 *  - `cta`     品牌实底:选中整块取品牌 CTA 色(亮档黑底白字),与主按钮同源。适合「主导航级」分段。
 *  - `muted`   容器内浅底:选中整块取 muted 灰底 + 字重加粗,无边框。适合「容器里的一排平级 Tab」
 *              (2026-12-13 加,同笔消费方:fin-accounting / hr-lifecycle / hr-approval 三处页内 Tab)。
 *              刻意用 `border-0` 抵消 base 的 1px 边:这一族的原貌就是无边框,留着透明边会让高度多 2px。
 *  - `tinted`  灰底/实底二态:未选中有 muted 灰底、选中翻成 CTA 实底(黑白反转)。适合「密集筛选条」
 *              (2026-12-13 加,同笔消费方:AiFeed 的排序条 + Leaderboard 的供应商筛选共 5 处)。
 *              与 `muted` 的区别在未选中态:那是无底靠底色的容器,这是自带灰底的独立按钮。
 *
 * `cta` 不能并入 `outline`:两者的令牌在亮档正好相反(cta 黑底白字 / 反白选中是白底黑字),
 * 互串会把「主按钮级选中」画成「反白选中」,暗档同理。
 *
 * 刻意**不预留**空 variant(2026-12-12 立规矩后自查):AGENTS §4「新增角色必须同笔有消费方」。
 * 早先写过的 `solid`(`bg-selection`)/`soft`(`bg-accent`)两档在迁完 39 处时是 **0 消费方**,
 * 属"造了没人用、还让人以为有两种形态可选"的死代码,已删除。那两族(裸 button 里的
 * `bg-slate-900` 独立分段、`bg-muted` 容器内的选中块)真要迁时,连同**同笔的消费方**一起
 * 把 variant 加回来 —— 先有调用点,再有档位。
 *
 * 不覆盖的三种(刻意不并进来,语义不同):
 *  - 下划线标签页(选中 `border-b-2`):属 Tab 语义,用 `Tabs`;
 *  - 卡片式切换(选中加阴影/描边、`flex-col p-3`):属卡片选择,用 Card + 选中描边;
 *  - 有固定高度的图标方块(如 `h-6 w-6`):属图标按钮,用 `Button size="icon"`。
 *
 * 高度:靠上下内边距撑出,不走 Button 的 `h-*` 固定档 —— 可选项常与文本同排,
 * 固定高度会在密集列表里错行。
 */

const chipVariants = cva(
  [
    // 刻意不带字重:字重属排版层,不属「可选中」语义。带上它会让原本 400 的调用点被
    // 静默加粗(实测迁移 30 处里有 17 处原按钮是默认字重)。需要强调的调用方自己写。
    'inline-flex items-center justify-center gap-1.5 whitespace-nowrap border border-stroke-default transition-colors',
    'focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-stroke-focus',
    'disabled:pointer-events-none disabled:opacity-50',
  ].join(' '),
  {
    variants: {
      variant: {
        outline: '',
        cta: '',
        muted: '',
        tinted: '',
      },
      size: {
        sm: 'rounded-md px-2 py-0.5 text-size-badge',
        md: 'rounded-md px-3 py-1.5 text-body',
      },
      selected: {
        true: '',
        false: '',
      },
    },
    compoundVariants: [
      {
        variant: 'outline',
        selected: true,
        class: 'border-stroke-selected bg-primary/10 text-primary',
      },
      {
        variant: 'outline',
        selected: false,
        class: 'border-stroke-default text-muted-foreground hover:text-foreground',
      },
      {
        variant: 'cta',
        selected: true,
        class: 'border-transparent bg-cta text-cta-foreground',
      },
      {
        variant: 'cta',
        selected: false,
        class: 'border-stroke-default text-muted-foreground hover:bg-muted hover:text-foreground',
      },
      {
        variant: 'muted',
        selected: true,
        class: 'border-0 bg-muted font-medium text-foreground',
      },
      {
        variant: 'muted',
        selected: false,
        class: 'border-0 text-muted-foreground hover:bg-muted/60 hover:text-foreground',
      },
      {
        variant: 'tinted',
        selected: true,
        class: 'border-0 bg-cta text-cta-foreground',
      },
      {
        variant: 'tinted',
        selected: false,
        class: 'border-0 bg-muted text-muted-foreground hover:bg-accent hover:text-foreground',
      },
    ],
    defaultVariants: { variant: 'outline', size: 'md', selected: false },
  },
)

export interface SelectableChipProps
  extends
    Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, 'type'>,
    Omit<VariantProps<typeof chipVariants>, 'selected'> {
  /** 是否选中。基座据此设置外观与 `aria-pressed`,调用方不需要也不应该自己再写 aria-pressed。 */
  selected: boolean
}

export function SelectableChip({
  selected,
  variant,
  size,
  className,
  children,
  ...props
}: SelectableChipProps) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      data-state={selected ? 'on' : 'off'}
      className={cn(chipVariants({ variant, size, selected }), className)}
      {...props}
    >
      {children}
    </button>
  )
}

// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
