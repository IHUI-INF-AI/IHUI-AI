// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

import { cn } from '@/lib/utils'

/**
 * 按状态值取色的小徽标:外壳(圆角/内距/字号/字重)只写一份,颜色由调用方传入的对照表决定。
 *
 * 抽出来的起因:`admin/relay/enterprise`、`admin/relay/plugins`、`developer/enterprise` 三页
 * 各写一份逐字相同的 `Badge`(157 字符),只有里面的状态→颜色表不同(分别 8 / 2 / 7 条)。
 * 颜色表是各域自己的业务字典(relay 有 terminated、plugins 只有 enabled/disabled),
 * 该留在原处;重复的只是"外壳怎么写"这一段,收在这里。
 */
export function ToneBadge({
  status,
  tone,
}: {
  status: string
  tone: Record<string, string>
}) {
  return (
    <span
      className={cn(
        'rounded-md px-2 py-0.5 text-label font-medium',
        tone[status] ?? 'bg-muted text-muted-foreground',
      )}
    >
      {status}
    </span>
  )
}