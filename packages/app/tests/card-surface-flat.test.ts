// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠


/**
 * 静息卡片表面零投影回归锁(2026-12-18,李总真机反馈「同一页面一会有一会没描边、投影不一致且被容器硬裁」)。
 *
 * 钉两件事:cardSurface 只给底色 + 圆角,cardSurfaceRaised 只加 1px 中性描边;
 * 两者都不许携带 elevation / shadow 契约 —— 静息卡片不投影,投影只留给非模态浮件。
 */
import { describe, expect, it } from 'vitest'
import { cardSurface, cardSurfaceRaised } from '../../ui-native/src/card-appearance'

const tk = {
  surface: { card: '#ffffff' },
  stroke: { default: '#00000014', subtle: '#0000000a' },
}

describe('静息卡片表面零投影', () => {
  it('cardSurface 只给底色与圆角,不携带任何投影键', () => {
    const style = cardSurface(tk) as Record<string, unknown>
    expect(style.backgroundColor).toBe('#ffffff')
    expect(style).not.toHaveProperty('elevation')
    expect(style).not.toHaveProperty('shadowOpacity')
    expect(style).not.toHaveProperty('shadowRadius')
    expect(style).not.toHaveProperty('shadowOffset')
  })

  it('cardSurfaceRaised 只加 1px 中性描边,同样不携带投影', () => {
    const style = cardSurfaceRaised(tk) as Record<string, unknown>
    expect(style.borderWidth).toBe(1)
    expect(style.borderColor).toBe('#00000014')
    expect(style).not.toHaveProperty('elevation')
    expect(style).not.toHaveProperty('shadowOpacity')
  })
})
