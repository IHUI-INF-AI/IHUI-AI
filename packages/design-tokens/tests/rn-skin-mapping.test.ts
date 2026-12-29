// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 本包：RN 皮肤映射单一源的回归锁（2026-12-18 立）。
// 立因：水墨山河皮肤此前只覆写 surface.card/muted/light，漏了页底 surface.bg ——
// 皮肤下页底停在基准灰 #F5F5F5、卡面却是宣纸 #FCFAF2，出现「区域容器底色跟页底冲突」；
// 且共享层 getRnTokens 完全不感知皮肤、className 通道 CSS 变量也没皮肤，三条取色通道分家。
// 本文件钉住「一份映射、三条通道同色」：改皮肤表或改映射若漏掉某层，这里直接红。
import { describe, expect, it } from 'vitest'
import { SKIN_PRESETS } from '../src/skins'
import {
  applyRnSkinToTokens,
  getActiveRnSkin,
  getRnTokens,
  rnDarkTokens,
  rnLightTokens,
  rnSkinCssVars,
  setActiveRnSkin,
} from '../src/rn-tokens'

describe('RN 皮肤映射：一份色板覆盖四层底色', () => {
  it('亮/暗两档：页底/卡面/次面/输入底/顶栏层全部取自 SKIN_PRESETS', () => {
    for (const mode of ['light', 'dark'] as const) {
      const palette = SKIN_PRESETS.ink[mode]
      const target = structuredClone(mode === 'dark' ? rnDarkTokens : rnLightTokens)
      applyRnSkinToTokens(target, mode, 'ink')
      expect(target.surface.bg).toBe(palette.background)
      expect(target.surface.card).toBe(palette.card)
      expect(target.surface.muted).toBe(palette.muted)
      expect(target.surface.inputBg).toBe(palette.muted)
      expect(target.brand.DEFAULT).toBe(palette.primary)
      expect(target.text.primary).toBe(palette.foreground)
      expect(target.line.container).toBe(palette.border)
      expect(target.line.containerStrong).toBe(mode === 'light' ? '#A9A192' : '#4A5459')
      // CTA 与状态色不随皮肤染（防「水墨 + 深色」白底白字）
      expect(target.brand.cta).toBe((mode === 'dark' ? rnDarkTokens : rnLightTokens).brand.cta)
      expect(target.brand.ctaForeground).toBe(
        (mode === 'dark' ? rnDarkTokens : rnLightTokens).brand.ctaForeground,
      )
    }
  })

  it('共享层 getRnTokens：设皮肤后返回皮肤色，退出后回到基准表（不残留、不污染源表）', () => {
    try {
      expect(getActiveRnSkin()).toBeNull()
      expect(getRnTokens('light')).toBe(rnLightTokens)
      expect(getRnTokens('dark')).toBe(rnDarkTokens)

      setActiveRnSkin('ink')
      const light = getRnTokens('light')
      expect(light.surface.bg).toBe(SKIN_PRESETS.ink.light.background)
      expect(light.surface.card).toBe(SKIN_PRESETS.ink.light.card)
      expect(getRnTokens('light')).toBe(light) // 同皮肤同明暗对象身份稳定
      expect(getRnTokens('dark').surface.bg).toBe(SKIN_PRESETS.ink.dark.background)
      // 源表未被就地改写
      expect(rnLightTokens.surface.bg).toBe('#F5F5F5')
      expect(rnDarkTokens.surface.bg).toBe('#242424')

      setActiveRnSkin(null)
      expect(getRnTokens('light')).toBe(rnLightTokens)
    } finally {
      setActiveRnSkin(null)
    }
  })

  it('className 通道 rnSkinCssVars：三层层底色变量与 JS token 同值', () => {
    for (const mode of ['light', 'dark'] as const) {
      const palette = SKIN_PRESETS.ink[mode]
      const vars = rnSkinCssVars(mode, 'ink')
      expect(vars['--color-background']).toBe(palette.background)
      expect(vars['--color-card']).toBe(palette.card)
      expect(vars['--color-muted']).toBe(palette.muted)
      expect(vars['--color-foreground']).toBe(palette.foreground)
      expect(vars['--color-line-container']).toBe(palette.border)
      expect(vars['--color-line-container-strong']).toBe(mode === 'light' ? '#A9A192' : '#4A5459')
      expect(vars['--color-brand']).toBe(palette.primary)
      // CTA 不随皮肤染
      expect(vars['--color-cta']).toBeUndefined()
      expect(vars['--color-cta-foreground']).toBeUndefined()
    }
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
