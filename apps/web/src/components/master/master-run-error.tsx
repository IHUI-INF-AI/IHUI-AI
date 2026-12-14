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
import { cleanRunErrorText } from '@ihui/shared'

export interface MasterRunErrorNoticeProps {
  message?: string | null
  /** block = 独立红条（详情弹层、抽屉）；line = 行内一句话（列表行）。 */
  variant?: 'block' | 'line'
  /** 最多几行，0 表示不截断。列表行用 2，详情用 0。 */
  lines?: 0 | 1 | 2
  className?: string
}

/**
 * 一条报错该怎么说（清洗的唯一入口）。
 *
 * 展示之外还有一处必须走它：把失败原文交给总管去诊断时，
 * 若原样递过去，模型读到的是 `…：True 0f3c2a9e-…`，会拿这串东西当线索。
 */
export function cleanRunError(message?: string | null): string {
  const raw = String(message ?? '').trim()
  if (!raw) return ''
  // 清洗口径的唯一实现在 @ihui/shared：Web、RN、共享屏三处若各写一份，
  // 同一条失败记录会在不同屏幕上是不同说法。
  return cleanRunErrorText(raw)
}

export function MasterRunErrorNotice({
  message,
  variant = 'block',
  lines = 0,
  className,
}: MasterRunErrorNoticeProps) {
  const text = cleanRunError(message)
  if (!text) return null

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
