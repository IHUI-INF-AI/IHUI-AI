// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { Button } from '@ihui/ui-react'
import * as React from 'react'
import { Trash2 } from 'lucide-react'
import { cva, type VariantProps } from 'class-variance-authority'

import { cn } from '@/lib/utils'

import { MASTER_FOCUS_RING } from './master-form-fields'

/**
 * MasterButton —— master 域描边按钮的域内薄壳(2026-12-12 立)。
 *
 * 为什么需要它:master 域有 55 处裸 `<button>`,其中 14 处是**逐字相同**的一条
 * class 串(`inline-flex items-center gap-1 rounded-md border border-line-container
 * bg-master-surface px-2.5 py-1.5 text-size-caption text-master-ink-muted transition
 * hover:bg-master-soft-2 disabled:cursor-not-allowed disabled:opacity-40`),
 * 连禁用态的两个修饰词都一处不差地抄在五个文件里。这不是"域内风格",是同一套外观
 * 被复制了 14 份 —— 改一处就得记得改 14 处。
 *
 * 为什么是**域内**薄壳而不是 `Button` 的新 variant(AGENTS §4 的取舍):
 * master 是独立的暖色域(`--color-master-*` 21 个令牌),它的描边色、墨色、hover 底
 * 都与通用 `stroke-*`/`muted` 系不同源。把域色塞进 `@ihui/ui-react` 的 Button 等于
 * 让通用基座认识某个业务域,方向反了;反过来让 master 改用通用档又等于抹掉这个域的
 * 视觉身份。正确位置就是域内的薄壳:外观单位在域内收敛,通用基座保持不认识业务域。
 *
 * 七档 tone 都对应真实消费方(AGENTS §4「新增角色必须同笔有消费方」,没有消费方的档一律不开):
 * `neutral` 次级操作(也是默认档)、`danger` 描边删除、`dangerSolid` 最终确认(实底红,3 处)、
 * `gold` 金标审批、`goldLine`/`line3` 偏好档的选中/未选中两态(各 2 处)、
 * `inkSolid` 实底墨主操作。
 * (2026-12-19：`onDark` 原只服务驾驶舱墨色顶栏；顶栏回归纯白/纯黑后 0 消费，已删。
 *  页头四枚次级动作改为无框文字按钮，走通用 `Button variant="bare"`，不再走本薄壳。)
 * 三档 size 按实测密度:`badge`(12px/20px 紧凑)、`caption`(12px/24px,最常用)、
 * `label`(14px/32px,对话框主操作)。
 *
 * **无描边可点元素不走这里**,走 `@ihui/ui-react` 的 `TapTarget`(工具条文字按钮、
 * 整行可点项、图标小方块)。本组件只管"有描边的按钮外观",TapTarget 只管"没有外观、
 * 只缺焦点环和禁用语义"的可点层 —— 两个抽象按「有没有外观」分工,不重叠。
 *
 * 已覆盖(2026-12-12 第二批):`bg-master-ink` 实底主操作 11 处收进 `tone="inkSolid"`,
 * 顺带收正三处前景令牌错用(见 inkSolid 注释)。仍未覆盖的 `bg-master-canvas`、`border-line-container`
 * 暂不进基座:它们的差异在底色或语义(实底主操作该走通用 Button 口径),硬塞进来
 * 反而把"薄壳"做成第二个通用 Button。等哪一档出现第三个消费方,再按同一规矩加。
 */

const masterButtonVariants = cva(
  [
    // `transition`(不是 transition-colors):`gold`/`inkSolid` 的悬停是 `opacity-90`,
    // 而 opacity 不在颜色过渡组里 —— 写 transition-colors 会让这两档的悬停从「渐变」变「瞬跳」。
    'inline-flex items-center justify-center gap-1.5 rounded-md border border-line-container whitespace-nowrap transition hover:bg-transparent',
    'disabled:cursor-not-allowed disabled:opacity-50',
    MASTER_FOCUS_RING,
  ].join(' '),
  {
    variants: {
      tone: {
        // 描边中性(默认):域内最常见的"次级操作"
        neutral:
          'border-line-container bg-master-surface text-master-ink-muted hover:bg-master-soft-2',
        // 描边删除:危险但还没到最后一步
        danger: 'bg-master-surface text-master-red hover:bg-master-red-soft',
        // 实底删除:对话框的最终确认(不可逆那一下)
        dangerSolid:
          'border-line-danger bg-master-red font-medium text-master-red-foreground hover:bg-master-red',
        // 金标:审批类主操作
        gold: 'bg-master-gold-soft text-master-gold hover:opacity-90',
        // 金线:偏好档的"已选中"态(线是实金,字是正文墨)
        goldLine: 'bg-master-gold-soft text-master-ink hover:bg-master-soft',
        // 淡线:偏好档的"未选中"态,以及恢复默认这类不去强调的动作
        line3: 'border-line-divider bg-master-surface text-master-ink-muted hover:bg-master-soft',
        // 实底墨:域内主操作(新建/保存/派活/对话)。前景**只能**用 ink-foreground ——
        // 亮档 #ffffff / 暗档 #221f1a,跟着墨底自动反转。写 text-master-surface(#ffffff/#22201c)
        // 或 text-master-canvas(#fbfaf7/#1a1815)只在亮档「看着差不多」,暗档靠画布恰好变深
        // 才碰巧能读,语义上是拿画布色/卡片色当前景 —— 实为错用(2026-12-12 实测 11 处里 5 处)。
        inkSolid:
          'border-line-focus bg-master-ink font-medium text-master-ink-foreground hover:opacity-90',
      },
      size: {
        badge: 'text-size-badge',
        caption: 'text-size-caption',
        // 实测第四档:11 处墨底主操作里 6 处是 `px-3 py-1.5`,与 caption(px-2.5)差 2px、
        // 与 label(px-3.5)差 2px,两边都不贴合。字号落 caption(11px);需要 12px 的调用方
        // 自己加 `text-size-label` —— 这是「密度」与「字号」分离的唯一一处,不推广到别的档。
        compact: 'text-size-caption',
        label: 'text-size-label',
      },
    },
    defaultVariants: { tone: 'neutral', size: 'caption' },
  },
)

/**
 * size 档 → Button 基座 padX/padY 档：原 cva 内联的 px/py 覆盖收归 Button 内边距档位。
 * MASTER_BUTTON_PADDING_CLASSES 供非 Button 元素（如 Link）补回同等内边距，保持与 Button 路径同值。
 */
const MASTER_BUTTON_PADDING = {
  badge: { padX: '1.5', padY: '0.5' },
  caption: { padX: '2.5', padY: '1.5' },
  compact: { padX: '3', padY: '1.5' },
  label: { padX: '3.5', padY: '2' },
} as const

export const MASTER_BUTTON_PADDING_CLASSES = {
  badge: 'px-1.5 py-0.5',
  caption: 'px-2.5 py-1.5',
  compact: 'px-3 py-1.5',
  label: 'px-3.5 py-2',
} as const

export interface MasterButtonProps
  extends
    React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof masterButtonVariants> {}

export const MasterButton = React.forwardRef<HTMLButtonElement, MasterButtonProps>(
  function MasterButton({ tone, size, className, type = 'button', ...props }, ref) {
    const padding = MASTER_BUTTON_PADDING[size ?? 'caption']
    return (
      <Button
        variant="tertiary"
        size="auto"
        padX={padding.padX}
        padY={padding.padY}
        ref={ref}
        type={type}
        className={cn(masterButtonVariants({ tone, size }), className)}
        {...props}
      />
    )
  },
)

interface MasterDeleteButtonProps extends Omit<MasterButtonProps, 'tone'> {
  /** 垃圾桶图标尺寸类名，默认与 master 行内操作按钮一致。 */
  iconClassName?: string
}

/**
 * master 域统一的危险删除按钮：固定 danger 档与垃圾桶图标，保留调用方原有事件、禁用态和尺寸。
 * 仅收口带文案的删除操作按钮，图标型/确认态切换按钮不在此列。
 */
export const MasterDeleteButton = React.forwardRef<HTMLButtonElement, MasterDeleteButtonProps>(
  function MasterDeleteButton({ iconClassName = 'h-3.5 w-3.5', children, ...props }, ref) {
    return (
      <MasterButton ref={ref} tone="danger" {...props}>
        <Trash2 className={iconClassName} />
        {children}
      </MasterButton>
    )
  },
)

export { masterButtonVariants }
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
