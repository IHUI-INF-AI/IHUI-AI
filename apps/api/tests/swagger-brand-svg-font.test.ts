import { describe, expect, it } from 'vitest'
import { buildSwaggerLogo, buildSwaggerTheme } from '../src/plugins/swagger-theme.js'

describe('swagger brand svg fonts', () => {
  it('bakes HarmonyOS Sans SC glyph paths for logo and favicon', () => {
    const logo = buildSwaggerLogo().content
    const favicon = buildSwaggerTheme().favicon[0]?.content ?? ''
    // <img> / favicon 里的 SVG 拿不到页面 @font-face，必须转轮廓而不是留 <text> 回落系统字体。
    expect(logo).not.toContain('<text')
    expect(favicon).not.toContain('<text')
    expect(logo).toContain('aria-label="IHUI"')
    expect(favicon).toContain('aria-label="I"')
    expect((logo.match(/<path/g) ?? []).length).toBeGreaterThanOrEqual(5)
    expect((favicon.match(/<path/g) ?? []).length).toBeGreaterThanOrEqual(1)
  })
})
