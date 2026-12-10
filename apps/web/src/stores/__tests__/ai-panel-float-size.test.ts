// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { afterEach, describe, expect, it } from 'vitest'
import { defaultFloatHeightFor, readViewportSize } from '@/lib/ai-panel-bucket'
import { useAiPanelStore } from '@/stores/ai-panel'

/**
 * 浮窗默认高度 = 屏高 80%(2026-12-10 用户定档「现在这高度太低了」)。
 * 守三件事:
 * ① 尺寸来源有独立标记 —— 没调过就永远跟随屏高 80%,调过就死守用户绝对值;
 * ② 盘上没有这一位的老档,只有"原封 400×600"算没调过(否则会抹掉用户自己拉的窗口);
 * ③ 标记必须进 partialize,否则刷新后又变回"没调过"、把用户尺寸覆盖掉。
 */
describe('ai-panel · 默认高度 = 屏高 80%', () => {
  const options = useAiPanelStore.persist.getOptions()
  const original = useAiPanelStore.getState()

  afterEach(() => {
    useAiPanelStore.setState({ floatSize: original.floatSize })
  })

  it('未自定义尺寸时,merge 按当前视口 80% 给高度', () => {
    const vp = readViewportSize()
    const merged = options.merge!(
      { floatSize: { width: 400, height: 600 }, floatSizeCustomized: false },
      useAiPanelStore.getState(),
    ) as { floatSize: { width: number; height: number } }
    expect(merged.floatSize.height).toBe(defaultFloatHeightFor(vp.height))
  })

  it('用户拉过的尺寸不被默认档覆盖', () => {
    const merged = options.merge!(
      { floatSize: { width: 412, height: 642 }, floatSizeCustomized: true },
      useAiPanelStore.getState(),
    ) as { floatSize: { width: number; height: number } }
    expect(merged.floatSize).toEqual({ width: 412, height: 642 })
  })

  it('尺寸来源标记进 partialize(否则刷新即丢)', () => {
    const snapshot = options.partialize!({
      ...useAiPanelStore.getState(),
      floatSizeCustomized: true,
    } as never) as Record<string, unknown>
    expect(snapshot.floatSizeCustomized).toBe(true)
  })

  it('setFloatSize 的 customized 标记三态:置真 / 置假 / 不传则保持', () => {
    useAiPanelStore.getState().setFloatSize({ width: 400, height: 700 }, { customized: true })
    expect(useAiPanelStore.getState().floatSizeCustomized).toBe(true)
    useAiPanelStore.getState().setFloatSize({ width: 400, height: 700 })
    expect(useAiPanelStore.getState().floatSizeCustomized).toBe(true)
    useAiPanelStore.getState().setFloatSize({ width: 400, height: 700 }, { customized: false })
    expect(useAiPanelStore.getState().floatSizeCustomized).toBe(false)
  })

  it('v5 老盘迁移:原封 400×600 判未自定义,其它高度判用户自定义', () => {
    const legacyDefault = options.migrate!({ floatSize: { width: 400, height: 600 } }, 5) as {
      floatSizeCustomized?: boolean
    }
    expect(legacyDefault.floatSizeCustomized).toBe(false)

    const legacyCustom = options.migrate!({ floatSize: { width: 412, height: 642 } }, 5) as {
      floatSizeCustomized?: boolean
    }
    expect(legacyCustom.floatSizeCustomized).toBe(true)
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
