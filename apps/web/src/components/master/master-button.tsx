// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import * as React from 'react'
import { cva, type VariantProps } from 'class-variance-authority'

import { cn } from '@/lib/utils'

/**
 * MasterButton —— master 域描边按钮的域内薄壳(2026-12-12 立)。
 *
 * 为什么需要它:master 域有 55 处裸 `<button>`,其中 14 处是**逐字相同**的一条
 * class 串(`inline-flex items-center gap-1 rounded-md border border-master-line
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
 * 三档 tone 对应真实语义:`neutral` 常规操作、`danger` 删除/撤销、`gold` 金标(审批类)。
 * 三档 size 按实测密度:`badge`(12px/20px 紧凑)、`caption`(12px/24px,最常用)、
 * `label`(14px/32px,对话框主操作)。
 *
 * 未覆盖的 `border-master-line-2/-3`、`bg-master-canvas`、`h-7`/`h-8` 固定高档
 * (共 41 处)暂不进基座:它们的模板差异在底色与高度上,硬塞进来要开四五个 tone,
 * 反而把"薄壳"做成第二个通用 Button。等哪一档出现第三个消费方,再按同一规矩加。
 */

const masterButtonVariants = cva(
  [
    'inline-flex items-center justify-center gap-1 rounded-md border whitespace-nowrap transition-colors',
    'disabled:cursor-not-allowed disabled:opacity-40',
    'focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-stroke-focus',
  ].join(' '),
  {
    variants: {
      tone: {
        neutral: 'border-master-line bg-master-surface text-master-ink-muted hover:bg-master-soft-2',
        danger: 'border-master-red-soft bg-master-surface text-master-red hover:bg-master-red-soft',
        gold: 'border-master-gold-soft bg-master-gold-soft text-master-gold hover:opacity-90',
      },
      size: {
        badge: 'px-1.5 py-0.5 text-size-badge',
        caption: 'px-2.5 py-1.5 text-size-caption',
        label: 'px-3.5 py-2 text-size-label',
      },
    },
    defaultVariants: { tone: 'neutral', size: 'caption' },
  },
)

export interface MasterButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof masterButtonVariants> {}

export function MasterButton({ tone, size, className, type = 'button', ...props }: MasterButtonProps) {
  return <button type={type} className={cn(masterButtonVariants({ tone, size }), className)} {...props} />
}

export { masterButtonVariants }
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
