import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

const VIEW_SOURCE = readFileSync(
  join(dirname(fileURLToPath(import.meta.url)), '..', 'model-pnl-view.tsx'),
  'utf8',
)

describe('模型成本利润监控宽屏模式', () => {
  it('剧场固定浮层走工作区封闭画框：inset-0 以卡片为包含块，不再手写 --work-area-left 视口偏移', () => {
    // 工作区卡片是 fixed 包含块后，再叠加 left:var(--work-area-left) 会在卡片内二次右移、右侧被裁。
    expect(VIEW_SOURCE).not.toMatch(/left:\s*'var\(--work-area-left/)
    expect(VIEW_SOURCE).toContain(
      "theater && 'fixed inset-0 z-overlay overflow-auto bg-background p-0'",
    )
  })
})
