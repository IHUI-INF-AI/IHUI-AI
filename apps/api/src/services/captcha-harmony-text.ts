// 验证码 SVG 字体统一：把 HarmonyOS Sans SC 字形轮廓直接渲染为 <path>，不依赖系统 monospace。
import {
  HARMONY_CAPTCHA_FONT_UPEM,
  HARMONY_CAPTCHA_OUTLINES,
} from '@ihui/shared/design/captcha-font-outlines'

export type CaptchaFontWeight = 'regular' | 'bold'

interface GlyphOptions {
  x: number
  y: number
  fontSize: number
  fill: string
  weight?: CaptchaFontWeight
  rotate?: number
  /** 旋转中心；缺省按验证码原逻辑取基线下方 6px（相对 x/y 的绝对坐标） */
  rotateOriginY?: number
}

function glyphEntry(ch: string, weight: CaptchaFontWeight): readonly [number, string] {
  const entry = HARMONY_CAPTCHA_OUTLINES[weight][ch]
  if (!entry) {
    const code = ch.codePointAt(0)?.toString(16) ?? '?'
    throw new Error(`captcha HarmonyOS font outline missing glyph U+${code}`)
  }
  return entry
}

/** 以 font-size 为基准的文本前进宽度（px）。 */
export function harmonyTextWidth(
  text: string,
  fontSize: number,
  weight: CaptchaFontWeight = 'regular',
): number {
  let units = 0
  for (const ch of text) units += glyphEntry(ch, weight)[0]
  return (units * fontSize) / HARMONY_CAPTCHA_FONT_UPEM
}

/** 单字 glyph 轮廓 <path>；空格无轮廓返回空字符串但仍计入 advance。 */
export function harmonyGlyphElement(ch: string, opts: GlyphOptions): string {
  const { x, y, fontSize, fill, weight = 'regular', rotate = 0 } = opts
  const [, d] = glyphEntry(ch, weight)
  if (!d) return ''
  const scale = fontSize / HARMONY_CAPTCHA_FONT_UPEM
  const pivotY = opts.rotateOriginY ?? y - 6
  const transform = rotate
    ? `translate(${x} ${y}) rotate(${rotate} 0 ${pivotY - y}) scale(${scale})`
    : `translate(${x} ${y}) scale(${scale})`
  return `<path d="${d}" fill="${fill}" transform="${transform}"/>`
}

/** 连续排版的文本轮廓；anchor=middle 时以 x 为中心。 */
export function harmonyTextElements(
  text: string,
  opts: {
    x: number
    y: number
    fontSize: number
    fill: string
    weight?: CaptchaFontWeight
    anchor?: 'start' | 'middle'
  },
): string {
  const { x, y, fontSize, fill, weight = 'regular', anchor = 'start' } = opts
  let cursor = anchor === 'middle' ? x - harmonyTextWidth(text, fontSize, weight) / 2 : x
  const parts: string[] = []
  for (const ch of text) {
    const [adv, d] = glyphEntry(ch, weight)
    if (d) parts.push(harmonyGlyphElement(ch, { x: cursor, y, fontSize, fill, weight }))
    cursor += (adv * fontSize) / HARMONY_CAPTCHA_FONT_UPEM
  }
  return parts.join('')
}
