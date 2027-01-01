// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

/**
 * 服务端 SVG 文字转轮廓：sharp 内置 SVG 渲染器不读取网页 @font-face，也不会去项目目录找
 * HarmonyOS 字体；直接把 <text> 用项目自带 TTF 转成路径，保证生成的图片/OG 图字形不落系统字体。
 */

import { fileURLToPath } from 'node:url'
import { openSync, type FontkitFont } from 'fontkit'
import { escapeXml } from '@ihui/shared/utils/xml-escape'

const CARD_FONT_FILES = {
  regular: fileURLToPath(new URL('../assets/fonts/HarmonyOS_Sans_SC.ttf', import.meta.url)),
  bold: fileURLToPath(new URL('../assets/fonts/HarmonyOS_Sans_SC_Bold.ttf', import.meta.url)),
}
let cardFonts: { regular: FontkitFont; bold: FontkitFont } | null = null

function loadFonts(): { regular: FontkitFont; bold: FontkitFont } {
  if (!cardFonts) {
    cardFonts = {
      regular: openSync(CARD_FONT_FILES.regular),
      bold: openSync(CARD_FONT_FILES.bold),
    }
  }
  return cardFonts
}

const NAMED_XML_ENTITIES: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
}

function decodeXmlEntities(value: string): string {
  return value.replace(/&(#x[0-9a-f]+|#\d+|amp|lt|gt|quot|apos);/gi, (match, body: string) => {
    const named = NAMED_XML_ENTITIES[body.toLowerCase()]
    if (named) return named
    if (body.startsWith('#')) {
      const code =
        body[1]?.toLowerCase() === 'x'
          ? Number.parseInt(body.slice(2), 16)
          : Number.parseInt(body.slice(1), 10)
      return Number.isFinite(code) ? String.fromCodePoint(code) : match
    }
    return match
  })
}

function numberAttribute(attrs: string, name: string, fallback: number): number {
  const match = new RegExp(`(?:^|\\s)${name}="([^"]*)"`).exec(attrs)
  const value = match ? Number.parseFloat(match[1] ?? '') : Number.NaN
  return Number.isFinite(value) ? value : fallback
}

function formatNumber(value: number): string {
  return String(Math.round(value * 10000) / 10000)
}

function optionalAttribute(attrs: string, name: string): string {
  const match = new RegExp(`(?:^|\\s)${name}="([^"]*)"`).exec(attrs)
  return match ? ` ${name}="${match[1]}"` : ''
}

export function outlineSvgTexts(svg: string): string {
  const fonts = loadFonts()
  return svg.replace(
    /<text\s+([^>]*)>([\s\S]*?)<\/text>/g,
    (_match, attrs: string, body: string) => {
      const anchor = /(?:^|\s)text-anchor="([^"]*)"/.exec(attrs)?.[1] ?? 'start'
      const x = numberAttribute(attrs, 'x', 0)
      const y = numberAttribute(attrs, 'y', 0)
      const fontSize = numberAttribute(attrs, 'font-size', 24)
      const fontWeight = numberAttribute(attrs, 'font-weight', 400)
      const letterSpacing = numberAttribute(attrs, 'letter-spacing', 0)
      const text = decodeXmlEntities(body)
      if (!text) return ''

      const font = fontWeight >= 600 ? fonts.bold : fonts.regular
      const run = font.layout(text)
      const scale = fontSize / font.unitsPerEm
      const spacingUnits = letterSpacing / scale
      const totalUnits = run.advanceWidth + spacingUnits * run.glyphs.length
      let cursor = anchor === 'middle' ? -totalUnits / 2 : anchor === 'end' ? -totalUnits : 0
      const paths: string[] = []
      for (let i = 0; i < run.glyphs.length; i += 1) {
        const glyph = run.glyphs[i]
        const position = run.positions[i]
        if (!glyph || !position) continue
        const d = glyph.path.toSVG()
        if (d && d !== 'M0 0Z') {
          const tx = x + (cursor + position.xOffset) * scale
          const ty = y - position.yOffset * scale
          paths.push(
            `<path transform="translate(${formatNumber(tx)} ${formatNumber(ty)}) scale(${formatNumber(scale)} ${formatNumber(-scale)})" d="${d}"/>`,
          )
        }
        cursor += position.xAdvance + spacingUnits
      }
      if (paths.length === 0) return ''
      return `<g${optionalAttribute(attrs, 'fill')}${optionalAttribute(attrs, 'fill-opacity')} aria-label="${escapeXml(text)}">${paths.join('')}</g>`
    },
  )
}
