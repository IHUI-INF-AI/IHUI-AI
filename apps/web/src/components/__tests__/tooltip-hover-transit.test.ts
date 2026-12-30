// 统一 Tooltip 悬停切换回归锁(2026-12-30)
//
// 病象:悬停侧栏按钮 A 出气泡后,指针一次移到相邻按钮 B,气泡不出现;
// 停住等多久都没用,必须再动 1px 才弹。按序悬停表现为「隔一个不出」。
//
// 根因:Radix TooltipProvider 的「可悬停内容」宽限区在指针离开 A 时把 provider 级
// isPointerInTransit 置 true,清除它的 document pointermove 监听晚于触发件自己的
// onPointerMove —— 落在 B 上的第一下 pointermove 读到 transit=true 被吞。我们的气泡
// 内容本身 pointer-events-none,宽限区没有存在意义,关掉即可(disableHoverableContent)。
//
// 本锁钉住三处 Provider 都不再打开宽限区,防止后续重构把默认值改回去。

import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

const HERE = dirname(fileURLToPath(import.meta.url))
const TOOLTIP_SRC = readFileSync(
  join(
    HERE,
    '..',
    '..',
    '..',
    '..',
    '..',
    'packages',
    'ui-react',
    'src',
    'components',
    'tooltip.tsx',
  ),
  'utf8',
)

describe('统一 Tooltip 悬停切换不吞首次移动(disableHoverableContent 回归锁)', () => {
  it('TooltipProvider 默认关闭可悬停内容宽限区,并把默认值传给 Radix Provider', () => {
    expect(TOOLTIP_SRC).toContain('disableHoverableContent = true')
    expect(TOOLTIP_SRC).toContain('disableHoverableContent={disableHoverableContent}')
  })

  it('无外层 Provider 的两处兜底 Provider 也关闭宽限区', () => {
    const matches = TOOLTIP_SRC.match(/skipDelayDuration=\{0\}\s+disableHoverableContent/g) ?? []
    expect(matches).toHaveLength(2)
  })
})
