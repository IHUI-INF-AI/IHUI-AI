import { describe, expect, it } from 'vitest'
import { generateCaptchaImage } from '../captcha'
import { CaptchaService } from '../captcha-service'
import { harmonyGlyphElement, harmonyTextElements } from '../captcha-harmony-text'

function decodeSvg(dataUri: string): string {
  const prefix = 'data:image/svg+xml;base64,'
  expect(dataUri.startsWith(prefix)).toBe(true)
  return Buffer.from(dataUri.slice(prefix.length), 'base64').toString('utf8')
}

const CAPTCHA_CHARS = 'ABCDEFGHJKMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789'

describe('captcha HarmonyOS Sans SC outlines', () => {
  it('covers every captcha alphabet and math glyph', () => {
    for (const ch of CAPTCHA_CHARS + ' 0123456789+×−=?') {
      for (const weight of ['regular', 'bold'] as const) {
        expect(() =>
          harmonyGlyphElement(ch, {
            x: 0,
            y: 0,
            fontSize: 20,
            fill: '#333',
            weight,
          }),
        ).not.toThrow()
      }
    }
  })

  it('generateCaptchaImage emits HarmonyOS outlines without system font text', () => {
    const svg = decodeSvg(generateCaptchaImage('AB34'))
    expect(svg).not.toContain('<text')
    expect(svg).not.toContain('font-family')
    expect(svg).toContain('<path')
  })

  it('CaptchaService image and math challenges both use HarmonyOS outlines', async () => {
    const service = new CaptchaService(null)
    const image = await service.generateChallenge('image')
    expect(image.type).toBe('image')
    const imageSvg = decodeSvg(image.imageData)
    expect(imageSvg).not.toContain('<text')
    expect(imageSvg).not.toContain('font-family')
    expect(imageSvg).toContain('<path')

    const math = await service.generateChallenge('math')
    expect(math.type).toBe('math')
    const mathSvg = decodeSvg(math.imageData)
    expect(mathSvg).not.toContain('<text')
    expect(mathSvg).not.toContain('font-family')
    expect(mathSvg).toContain('<path')
  })

  it('harmonyTextElements handles spaces and middle anchoring', () => {
    expect(
      harmonyTextElements('2 + 3 = ?', {
        x: 80,
        y: 29,
        fontSize: 20,
        fill: '#333',
        weight: 'bold',
        anchor: 'middle',
      }),
    ).toContain('<path')
  })
})
