// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * 失败原因的唯一外观（2026-12-14，第六轮）。
 *
 * 同一段报错原先有四种长相：详情的红框（14px）、抽屉的红条（12px 带 2 行截断）、
 * Web 任务行的一行红字、共享屏的另一套。人翻三处会以为它们不是同一件事。
 *
 * 这里只统一**外观**，不碰数据：清洗仍走 @ihui/shared 的 humanizeRunError，
 * 去内部 id 仍走 stripInternalIds —— 一条失败记录在任何位置长相与说法都一致。
 */
import { cn } from '@/lib/utils'
import { stripInternalIds } from './master-utils'
import { humanizeError } from './master-failure-brief'

export interface MasterRunErrorNoticeProps {
  message?: string | null
  /** block = 独立红条（详情弹层、抽屉）；line = 行内一句话（列表行）。 */
  variant?: 'block' | 'line'
  /** 最多几行，0 表示不截断。列表行用 2，详情用 0。 */
  lines?: 0 | 1 | 2
  className?: string
}

export function MasterRunErrorNotice({
  message,
  variant = 'block',
  lines = 0,
  className,
}: MasterRunErrorNoticeProps) {
  const raw = String(message ?? '').trim()
  if (!raw) return null

  // 顺序不能反：先剥内部 id（UUID/测试前缀），再做人话化。
  // 反过来的「先人话化再剥 id」只在布尔位于整串末尾时才认得出，库里常见的
  // 「子智能体没有产出结果：True 0f3c2a9e-…」会把布尔留在文案里、id 却没了。
  const text = humanizeError(stripInternalIds(raw))
  const clamp = lines > 0 ? (lines === 1 ? 'line-clamp-1' : 'line-clamp-2') : undefined

  if (variant === 'line') {
    return <span className={cn('text-master-red', clamp, className)}>{text}</span>
  }

  return (
    <p
      className={cn(
        'rounded-md bg-master-red-soft px-2.5 py-1.5 text-size-caption leading-5 text-master-red',
        clamp,
        className,
      )}
    >
      {text}
    </p>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
