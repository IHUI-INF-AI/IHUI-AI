import { describe, expect, it } from 'vitest'
import { HARMONY_PPTX_THEME_FONT, patchHarmonyPptxThemeXml } from '../design/pptx-theme-fonts'

const SAMPLE_THEME =
  '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
  '<a:theme xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" name="Office">' +
  '<a:themeElements><a:fontScheme name="Office">' +
  '<a:majorFont><a:latin typeface="Calibri Light" panose="020F0302020204030204"/><a:ea typeface=""/><a:cs typeface=""/>' +
  '<a:font script="Jpan" typeface="游ゴシック Light"/><a:font script="Hans" typeface="等线 Light"/>' +
  '<a:font script="Hant" typeface="新細明體"/><a:font script="Arab" typeface="Arial"/></a:majorFont>' +
  '<a:minorFont><a:latin typeface="Calibri" panose="020F0502020204030204"/><a:ea typeface=""/><a:cs typeface=""/>' +
  '<a:font script="Jpan" typeface="游ゴシック"/><a:font script="Hans" typeface="等线"/>' +
  '<a:font script="Hant" typeface="新細明體"/><a:font script="Arab" typeface="Arial"/></a:minorFont>' +
  '</a:fontScheme></a:themeElements></a:theme>'

describe('pptx theme font', () => {
  it('major/minor 默认字体槽与简繁中文脚本字体统一为 HarmonyOS Sans SC', () => {
    const patched = patchHarmonyPptxThemeXml(SAMPLE_THEME)
    for (const tag of ['majorFont', 'minorFont']) {
      const block = new RegExp(`<a:${tag}>([\\s\\S]*?)</a:${tag}>`).exec(patched)?.[1] ?? ''
      expect(block).toContain(`<a:latin typeface="${HARMONY_PPTX_THEME_FONT}"/>`)
      expect(block).toContain(`<a:ea typeface="${HARMONY_PPTX_THEME_FONT}"/>`)
      expect(block).toContain(`<a:cs typeface="${HARMONY_PPTX_THEME_FONT}"/>`)
      expect(block).toContain(`<a:font script="Hans" typeface="${HARMONY_PPTX_THEME_FONT}"/>`)
      expect(block).toContain(`<a:font script="Hant" typeface="${HARMONY_PPTX_THEME_FONT}"/>`)
      expect(block).not.toContain('Calibri')
      expect(block).not.toContain('等线')
      expect(block).not.toContain('宋体')
      expect(block).not.toContain('panose')
    }
    // 其它语言脚本兜底保持不变，避免影响非中文演示内容。
    expect(patched).toContain('<a:font script="Arab" typeface="Arial"/>')
    expect(patched).toContain('<a:font script="Jpan" typeface="游ゴシック"/>')
  })

  it('无主题字体块时原样返回，不破坏主题 XML', () => {
    const minimal =
      '<a:theme xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"><a:themeElements/></a:theme>'
    expect(patchHarmonyPptxThemeXml(minimal)).toBe(minimal)
  })
})
