// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  AI_FLOAT_DEFAULT_WIDTH,
  AI_FLOAT_MAX_DEFAULT_WIDTH,
  AI_FLOAT_MIN_WIDTH,
  defaultFloatWidthFor,
} from '@/lib/ai-panel-bucket'
import {
  AI_PANEL_DEFAULT_WIDTH,
  AI_PANEL_MAX_WIDTH,
  AI_PANEL_MIN_WIDTH,
  useAiPanelStore,
} from '@/stores/ai-panel'

/**
 * 防回退锁(2026-12-22 用户定档「把默认宽度设置为跟最小宽度一致 400 并且防回退」):
 * ① 停靠 AI 面板默认宽度 = 最小宽度 = 400,上限 720 不变;
 * ② 浮窗默认宽度 = 最小宽度 = 400,不再按屏宽 45% 给到 480;
 * ③ 旧 localStorage(version<7,含旧默认 480)由 migrate 强制覆盖 400;v7 起用户拖拽值保留;
 * ④ 首屏内联脚本 / GlobalShell 占位 fallback 与 store 同口径,杜绝旧默认在首帧回潮。
 */
describe('ai-panel · 默认宽度 = 最小宽度 = 400(防回退)', () => {
  const options = useAiPanelStore.persist.getOptions()

  it('停靠面板:默认宽度 === 最小宽度 === 400,上限仍为 720', () => {
    expect(AI_PANEL_MIN_WIDTH).toBe(400)
    expect(AI_PANEL_DEFAULT_WIDTH).toBe(400)
    expect(AI_PANEL_DEFAULT_WIDTH).toBe(AI_PANEL_MIN_WIDTH)
    expect(AI_PANEL_MAX_WIDTH).toBe(720)
    expect(useAiPanelStore.getState().width).toBe(400)
    expect(options.version).toBe(7)
  })

  it('浮窗:默认宽度 / 默认上限 / 最小宽度三档同为 400,任意视口默认均 400', () => {
    expect(AI_FLOAT_DEFAULT_WIDTH).toBe(400)
    expect(AI_FLOAT_MAX_DEFAULT_WIDTH).toBe(400)
    expect(AI_FLOAT_MIN_WIDTH).toBe(400)
    for (const vw of [640, 800, 900, 1000, 1200, 1279, 1600, 2560]) {
      expect(defaultFloatWidthFor(vw)).toBe(400)
    }
  })

  it('旧盘迁移:version<7 的宽度(含旧默认 480 与旧拖拽值)一律强制回 400', () => {
    for (const [legacyWidth, version] of [
      [480, 6],
      [600, 6],
      [380, 5],
      [720, 4],
    ] as const) {
      const migrated = options.migrate!({ width: legacyWidth }, version) as { width?: number }
      expect(migrated.width, `v${version} 旧盘 width=${legacyWidth} 应被覆盖为 400`).toBe(400)
    }
  })

  it('迁移只对旧版本生效:version=7 的用户拖拽宽度照常保留', () => {
    const migrated = options.migrate!({ width: 560 }, 7) as { width?: number }
    expect(migrated.width).toBe(560)
  })

  it('merge 收口:低于 400 抬到 400、高于 720 收到 720、脏值/缺省回默认 400', () => {
    const current = useAiPanelStore.getState()
    const widthOf = (width: unknown) =>
      (
        options.merge!({ width }, current) as {
          width: number
        }
      ).width
    expect(widthOf(100)).toBe(400)
    expect(widthOf(380)).toBe(400)
    expect(widthOf(480)).toBe(480)
    expect(widthOf(600)).toBe(600)
    expect(widthOf(9999)).toBe(720)
    expect(widthOf(Number.NaN)).toBe(400)
    expect(widthOf(undefined)).toBe(400)
  })

  it('setWidth 仍钳制在 [400, 720]', () => {
    const store = useAiPanelStore.getState()
    const original = store.width
    try {
      store.setWidth(100)
      expect(useAiPanelStore.getState().width).toBe(400)
      store.setWidth(9999)
      expect(useAiPanelStore.getState().width).toBe(720)
      store.setWidth(520)
      expect(useAiPanelStore.getState().width).toBe(520)
    } finally {
      useAiPanelStore.setState({ width: original })
    }
  })

  it('首屏内联脚本 / GlobalShell 占位 fallback 同口径 400,不给旧默认 480 留后门', () => {
    const layout = readFileSync(resolve(process.cwd(), 'app/layout.tsx'), 'utf-8')
    const shell = readFileSync(
      resolve(process.cwd(), 'src/components/layout/GlobalShell.tsx'),
      'utf-8',
    )
    expect(layout).toContain("d.style.setProperty('--ai-panel-width','400px')")
    expect(layout).toContain("d.style.setProperty('--ai-panel-occupy','406px')")
    expect(layout).toContain('p&&p.version>=7&&typeof w')
    expect(layout).toContain('w>=400&&w<=720')
    expect(layout).not.toContain('w>=320&&w<=720')
    expect(shell).toContain('var(--ai-panel-width, 400px)')
    expect(shell).not.toContain('var(--ai-panel-width, 480px)')
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
