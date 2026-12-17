// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 主题 token 单例(src/theme/active-tokens.ts)的取色契约回归。
 *
 * 钉两件事:
 *  1. **来回切换必须回得来**。旧实现 `const mutableTokens = {...rnLightTokens}` 只拷顶层,
 *     mutableTokens.brand 与 rnLightTokens.brand 同一对象 ⇒ apply('dark') 把 PALETTES.light
 *     本身涂成深色,apply('light') 退化成自我赋值,浅色永远回不来。
 *     而"切主题即重载 JS 所以无所谓"这句注释在 **release 下不成立**:
 *     DevSettings.reload() 在非 __DEV__ 是空实现,同一 JS 生命周期内确实会跑第二次 apply()。
 *  2. **源色板不得被就地改写**。rnLightTokens / rnDarkTokens 是被别处直接 import 的常量,
 *     就地覆写会让"未走单例"的读取方看到错色。
 */
import { describe, expect, it } from 'vitest'
import { rnLightTokens, rnDarkTokens, getRnTokens, rnSkinCssVars } from '@ihui/design-tokens'
import { commitRnSkin, commitRnTheme, currentRnTheme, tokens } from '../src/theme/active-tokens'

describe('主题 token 单例:切换必须可逆', () => {
  it('dark → light 后来回切换,取色回到浅色原值', () => {
    const lightCta = tokens.brand.DEFAULT
    const lightCard = tokens.surface.card

    expect(commitRnTheme('dark')).toBe(true)
    expect(tokens.brand.DEFAULT).toBe(rnDarkTokens.brand.DEFAULT)
    expect(tokens.surface.card).toBe(rnDarkTokens.surface.card)

    expect(commitRnTheme('light')).toBe(true)
    // 旧实现在这两行必红:PALETTES.light 已被 apply('dark') 就地污染
    expect(tokens.brand.DEFAULT).toBe(lightCta)
    expect(tokens.surface.card).toBe(lightCard)
  })

  it('切到深色后,源色板 rnLightTokens 仍是浅色(未被就地覆写)', () => {
    commitRnTheme('dark')
    expect(rnLightTokens.surface.card).toBe('#FFFFFF')
    expect(rnLightTokens.brand.DEFAULT).toBe('#000000')
    commitRnTheme('light')
  })

  it('重复设同一偏好返回 false(调用方据此跳过重载)', () => {
    commitRnTheme('dark')
    expect(commitRnTheme('dark')).toBe(false)
    expect(currentRnTheme()).toBe('dark')
    commitRnTheme('light')
    expect(commitRnTheme('light')).toBe(false)
  })
})

describe('水墨山河皮肤:CTA 档不随皮肤染(防暗档白底白字)', () => {
  it('明暗两档下 brand.cta / ctaForeground 仍取基准档,与 className bg-cta 的 CSS 变量同档', () => {
    expect(commitRnSkin('ink')).toBe(true)
    try {
      commitRnTheme('dark')
      expect(tokens.brand.DEFAULT).toBe('#C25A49')
      expect(tokens.brand.cta).toBe(rnDarkTokens.brand.cta)
      expect(tokens.brand.ctaForeground).toBe(rnDarkTokens.brand.ctaForeground)

      commitRnTheme('light')
      expect(tokens.brand.DEFAULT).toBe('#9E3B2E')
      expect(tokens.brand.cta).toBe(rnLightTokens.brand.cta)
      expect(tokens.brand.ctaForeground).toBe(rnLightTokens.brand.ctaForeground)
    } finally {
      commitRnSkin(null)
      commitRnTheme('light')
    }
  })
})

describe('水墨山河皮肤:页底 / 卡面 / 共享层 / className 四路同源(防页底与容器底色打架)', () => {
  it('亮档:surface.bg 必须跟皮肤走(#F6F2E7 宣纸底),不再停在基准灰 #F5F5F5', () => {
    expect(commitRnSkin('ink')).toBe(true)
    try {
      commitRnTheme('light')
      expect(tokens.surface.bg).toBe('#F6F2E7')
      expect(tokens.surface.card).toBe('#FCFAF2')
      expect(tokens.surface.muted).toBe('#EBE5D6')
      expect(tokens.surface.chrome).toBe('#FCFAF2')
      // 源表不被就地改写
      expect(rnLightTokens.surface.bg).toBe('#F5F5F5')
      expect(rnLightTokens.surface.card).toBe('#FFFFFF')
    } finally {
      commitRnSkin(null)
      commitRnTheme('light')
    }
  })

  it('暗档:surface.bg 取墨色深底 #14181A,与卡面 #1B2023 同族', () => {
    expect(commitRnSkin('ink')).toBe(true)
    try {
      commitRnTheme('dark')
      expect(tokens.surface.bg).toBe('#14181A')
      expect(tokens.surface.card).toBe('#1B2023')
      expect(tokens.surface.muted).toBe('#232A2D')
      expect(tokens.surface.chrome).toBe('#232A2D')
      expect(rnDarkTokens.surface.bg).toBe('#242424')
    } finally {
      commitRnSkin(null)
      commitRnTheme('light')
    }
  })

  it('共享层 getRnTokens 与单例同色,className 通道 CSS 变量同色', () => {
    expect(commitRnSkin('ink')).toBe(true)
    try {
      commitRnTheme('light')
      const shared = getRnTokens('light')
      expect(shared).not.toBe(rnLightTokens)
      expect(shared.surface.bg).toBe(tokens.surface.bg)
      expect(shared.surface.card).toBe(tokens.surface.card)
      expect(shared.surface.muted).toBe(tokens.surface.muted)
      expect(shared.brand.DEFAULT).toBe(tokens.brand.DEFAULT)
      expect(getRnTokens('dark').surface.bg).toBe('#14181A')
      // 对象身份稳定:同一皮肤同一明暗重复取,返回同一份缓存
      expect(getRnTokens('light')).toBe(shared)

      const lightVars = rnSkinCssVars('light', 'ink')
      expect(lightVars['--color-background']).toBe('#F6F2E7')
      expect(lightVars['--color-card']).toBe('#FCFAF2')
      expect(lightVars['--color-muted']).toBe('#EBE5D6')
      expect(lightVars['--color-foreground']).toBe('#202623')
      expect(lightVars['--color-stroke-default']).toBe('#C7C0AF')
      expect(lightVars['--color-brand']).toBe('#9E3B2E')
      const darkVars = rnSkinCssVars('dark', 'ink')
      expect(darkVars['--color-background']).toBe('#14181A')
      expect(darkVars['--color-card']).toBe('#1B2023')
    } finally {
      commitRnSkin(null)
      commitRnTheme('light')
    }
  })

  it('退出皮肤后共享层回到基准表(不残留皮肤值)', () => {
    expect(commitRnSkin('ink')).toBe(true)
    commitRnSkin(null)
    commitRnTheme('light')
    expect(getRnTokens('light')).toBe(rnLightTokens)
    expect(getRnTokens('dark')).toBe(rnDarkTokens)
    expect(tokens.surface.bg).toBe('#F5F5F5')
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
