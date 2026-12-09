// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { useAiPanelStore } from '@/stores/ai-panel'

/**
 * 浮窗「最大化态」记忆(2026-12-09)。
 * 这一条守两件事:
 * ① 最大化态**不得**重新进 store 的 partialize —— 实测 rehydrate 是异步落定的,挂载初期
 *    的 viewport/尺寸 effect 会先写一次快照,把盘上的 true 冲成 false(真机复现过);
 * ② 状态本身必须是纯布尔写入,绝不把满屏尺寸写回 floatSize(那会让刷新后窗口顶满整屏)。
 */
describe('ai-panel · floatMaximized', () => {
  const options = useAiPanelStore.persist.getOptions()

  it('partialize 不持久化 floatMaximized(交给独立键)', () => {
    const state = useAiPanelStore.getState()
    const snapshot = options.partialize!({ ...state, floatMaximized: true } as never) as Record<
      string,
      unknown
    >
    expect('floatMaximized' in snapshot).toBe(false)
  })

  it('merge 不恢复 floatMaximized,且旧盘上的脏值不会顶成满屏', () => {
    const current = useAiPanelStore.getState()
    const merged = options.merge!(
      { floatMaximized: true, floatSize: { width: 412, height: 642 } },
      current,
    ) as { floatMaximized: boolean; floatSize: { width: number; height: number } }
    expect(merged.floatMaximized).toBe(false)
    expect(merged.floatSize.width).toBeGreaterThan(0)
  })

  it('setFloatMaximized 是纯布尔写入,不碰 floatSize / floatPosition', () => {
    const before = {
      size: { ...useAiPanelStore.getState().floatSize },
      pos: { ...useAiPanelStore.getState().floatPosition },
    }
    useAiPanelStore.getState().setFloatMaximized(true)
    expect(useAiPanelStore.getState().floatMaximized).toBe(true)
    expect(useAiPanelStore.getState().floatSize).toEqual(before.size)
    expect(useAiPanelStore.getState().floatPosition).toEqual(before.pos)
    useAiPanelStore.getState().setFloatMaximized(false)
  })

  it('组件用独立键读写最大化态(源码契约)', () => {
    const src = readFileSync(resolve(process.cwd(), 'src/components/ai/ai-side-panel.tsx'), 'utf-8')
    expect(src).toContain("const AI_FLOAT_MAX_STORAGE_KEY = 'ihui-ai-panel-float-max'")
    expect(src).toMatch(/localStorage\.getItem\(AI_FLOAT_MAX_STORAGE_KEY\)/)
    expect(src).toMatch(/localStorage\.setItem\(AI_FLOAT_MAX_STORAGE_KEY/)
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
