// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import * as React from 'react'
import { cva, type VariantProps } from 'class-variance-authority'
import { type BadgeBaseProps } from '@ihui/design-tokens'
import {
  BADGE_DEFAULT_VARIANT,
  BADGE_PADDING_X_PX,
  BADGE_PADDING_Y_PX,
  BADGE_RADIUS_TIER,
  BADGE_TEXT_TIER,
  type BADGE_VARIANT_TIERS,
} from '@ihui/shared/ui/badge-spec'

import { cn } from '../lib/utils'

/**
 * 平台专属项(不下沉 badge-spec,两端允许不同形,逐条登记):
 *  - `border` + 各档 `border-transparent`:web base 自带边框通道,RN 只有 outline 档显式给边框;
 *  - 各档 hover 态 `hover:bg-…/80` 与 `transition-colors`:依赖 CSS :hover 通道,RN 无此通道;
 *  - `focus:outline focus:outline-2 focus:outline-offset-0 focus:outline-line-focus`:web 键盘可达性专属通道,
 *    RN 走 accessibilityRole / accessibilityLabel 另一条通道;
 *  - `inline-flex`:RN 的同义写法是 `flex-row`;
 *  - 类名字面量:必须留在本文件 —— Tailwind 只扫本仓 ui-react 源,spec 文件不在扫描面内,
 *    拼串产不出规则;且必须是标准类,调用方的覆盖类才能经 cn 正常盖住。
 *  ⇒ 取值档一律取自 badge-spec,本文件只做"档 → 本端承载类"的映射。
 *
 * ⚠️ `default` 档**色值两端不同**(web `bg-cta / text-cta-foreground` vs RN `bg-primary /
 * text-primary-foreground`):按规则6 允许不同形,**色值不下沉**,待机主定档;本票下沉的是
 * **四档的档名集合**(BADGE_VARIANT_TIERS)—— 同名档缺档才会静默掉色,那才是真缺口。
 */
const RADIUS_CLASS: Record<typeof BADGE_RADIUS_TIER, string> = { md: 'rounded-md' }
const PADDING_X_CLASS: Record<number, string> = { 10: 'px-2.5' }
/**
 * spec 的 2px 是上下内距基准;中文字形墨迹比行盒中心高约 1px,
 * 所以这里落成“上 3px / 下 1px”的光学补偿,盒总高保持不变。
 * 键必须是 spec 常量 2(改动 spec 时由 badge-wiring 判据拦下)。
 */
const PADDING_Y_CLASS: Record<number, string> = {
  2: 'pt-[calc(var(--spacing-2xs)_+_1px)] pb-[calc(var(--spacing-2xs)_-_1px)]',
}
const TEXT_CLASS: Record<typeof BADGE_TEXT_TIER, string> = { xs: 'text-xs' }

/**
 * 尺寸档(2026-12-15 立,徽章文字垂直居中单一源):
 * - default 固定 22px 视觉高度(与历史一致,不改全站布局),用 `leading-none` 把行盒
 *   压到 12px,再用 `pt-[calc(var(--spacing-2xs)_+_1px)] pb-[calc(var(--spacing-2xs)_-_1px)]` 做 1px 顶部光学补偿;
 * - md 是模型行/菜单行专用的 24px 档,固定 24px 高 + `leading-none` + `pt-0.5`。
 * 两档都靠固定高度 + `leading-none` 让 flex 居中作用在字形上,而不是 16px 行盒上。
 * 禁止调用方再手写 `py-0.5 + leading-tight` 这套旧几何(门 350 会报错)。
 */
const SIZE_CLASS = {
  default: [
    PADDING_X_CLASS[BADGE_PADDING_X_PX],
    PADDING_Y_CLASS[BADGE_PADDING_Y_PX],
    'h-[22px] justify-center',
    TEXT_CLASS[BADGE_TEXT_TIER],
    'leading-none',
  ].join(' '),
  md: 'h-6 justify-center px-2 pt-0.5 pb-0 text-label font-medium leading-none',
} as const

/**
 * 档名集合的消费形态:**类型级**键约束(Record<typeof BADGE_VARIANT_TIERS[number], …>)。
 * spec 增档而本端没给类名 ⇒ tsc 直接红 —— 这正是"缺档无告警"这一失效型的唯一挡法。
 */
const VARIANT_CLASS: Record<(typeof BADGE_VARIANT_TIERS)[number], string> = {
  default: 'border-transparent bg-cta text-cta-foreground hover:bg-cta/80',
  secondary: 'border-transparent bg-secondary text-secondary-foreground hover:bg-secondary/80',
  destructive:
    'border-transparent bg-destructive text-destructive-foreground hover:bg-destructive/80',
  outline: 'border-line-container text-foreground',
}

const badgeVariants = cva(
  [
    'inline-flex items-center border border-line-container font-semibold transition-colors',
    'focus:outline focus:outline-2 focus:outline-offset-0 focus:outline-line-focus',
    RADIUS_CLASS[BADGE_RADIUS_TIER],
  ].join(' '),
  {
    variants: {
      variant: VARIANT_CLASS,
      size: SIZE_CLASS,
    },
    defaultVariants: {
      variant: BADGE_DEFAULT_VARIANT,
      size: 'default',
    },
  },
)

export interface BadgeProps
  extends
    React.HTMLAttributes<HTMLDivElement>,
    BadgeBaseProps,
    Omit<VariantProps<typeof badgeVariants>, 'variant'> {}

function Badge({ className, variant, size, ...props }: BadgeProps) {
  return <div className={cn(badgeVariants({ variant, size }), className)} {...props} />
}

export { Badge, badgeVariants }
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
