// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { pdfBodyFontName, pdfBoldFontName, registerPdfChineseFonts } from '../pdf-service'

describe('pdf-service HarmonyOS Sans SC 单一字体', () => {
  it('正文字体与粗体都注册仓库内置 HarmonyOS TTF', () => {
    const calls: Array<{ name: string; path: string }> = []
    const doc = {
      registerFont(name: string, path: string) {
        calls.push({ name, path })
      },
    }

    registerPdfChineseFonts(doc)

    expect(pdfBodyFontName()).toBe('harmonyos')
    expect(pdfBoldFontName()).toBe('harmonyos-bold')
    expect(calls.map((call) => call.name)).toEqual(['harmonyos', 'harmonyos-bold'])
    expect(calls[0]?.path).toMatch(/assets[\\/]fonts[\\/]HarmonyOS_Sans_SC\.ttf$/)
    expect(calls[1]?.path).toMatch(/assets[\\/]fonts[\\/]HarmonyOS_Sans_SC_Bold\.ttf$/)
  })

  it('注册失败必须抛出，不得静默回退其他字体', () => {
    const doc = {
      registerFont() {
        throw new Error('font broken')
      },
    }
    expect(() => registerPdfChineseFonts(doc)).toThrow('font broken')
  })

  it('源码不再包含系统字体候选或 Helvetica 回退', () => {
    const source = readFileSync(new URL('../pdf-service.ts', import.meta.url), 'utf8')
    expect(source).not.toMatch(/simfang|simhei|wqy|PingFang|Microsoft YaHei|Helvetica/i)
    expect(source).toContain('HARMONY_PDF_FONT_NAME')
  })
})
