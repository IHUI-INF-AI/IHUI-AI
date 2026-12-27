import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

const VIEW_SOURCE = readFileSync(
  join(dirname(fileURLToPath(import.meta.url)), '..', 'model-pnl-view.tsx'),
  'utf8',
)

describe('模型成本利润监控宽屏模式', () => {
  it('固定浮层从工作区左边界开始，不压住左侧导航与 AI 面板', () => {
    expect(VIEW_SOURCE).toMatch(
      /theater\s*\?\s*\{\s*left:\s*'var\(--work-area-left,\s*var\(--sidebar-width,\s*160px\)\)'\s*\}\s*:\s*undefined/,
    )
  })
})