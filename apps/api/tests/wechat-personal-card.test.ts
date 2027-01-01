// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, expect, it } from 'vitest'
import sharp from 'sharp'
import { outlineSvgTexts } from '../src/services/svg-text-outline.js'
import {
  PERSONAL_CARD_HEIGHT,
  PERSONAL_CARD_WIDTH,
  personalCardQuerySchema,
  renderGroupCardSvg,
  renderPersonalSummaryCard,
  renderTransferCardSvg,
} from '../src/services/wechat-hub/personal-card.js'

const PNG_MAGIC = '89504e470d0a1a0a'

describe('personal wechat summary card', () => {
  it('parses query numbers and renders a 1080x1350 transfer PNG', async () => {
    const input = personalCardQuerySchema.parse({
      kind: 'transfer',
      date: '2026-12-21',
      demo: '0',
      inCount: '2',
      inTotal: '2200.00',
      inAcceptedCount: '1',
      inAcceptedTotal: '2000.00',
      inPendingCount: '1',
      inPendingTotal: '200.00',
      outCount: '1',
      outTotal: '614.30',
      outAcceptedCount: '1',
    })
    expect(input).toMatchObject({ kind: 'transfer', inCount: 2, inTotal: 2200, inPendingCount: 1 })
    const png = await renderPersonalSummaryCard(input)
    expect(png.subarray(0, 8).toString('hex')).toBe(PNG_MAGIC)
    const meta = await sharp(png).metadata()
    expect(meta.width).toBe(PERSONAL_CARD_WIDTH)
    expect(meta.height).toBe(PERSONAL_CARD_HEIGHT)
  })

  it('renders a group digest PNG and keeps zero counts readable', async () => {
    const input = personalCardQuerySchema.parse({
      kind: 'group',
      date: '2026-12-21',
      groups: '179',
      covered: '80',
      active: '2',
      messages: '30',
      selected: '3',
    })
    const svg = renderGroupCardSvg(input as Extract<typeof input, { kind: 'group' }>)
    expect(svg).toContain('个人微信群聊精选')
    expect(svg).toContain('筛出重点')
    const png = await renderPersonalSummaryCard(input)
    expect(png.subarray(0, 8).toString('hex')).toBe(PNG_MAGIC)

    const empty = personalCardQuerySchema.parse({ kind: 'group', date: '2026-12-21' })
    expect(renderGroupCardSvg(empty as Extract<typeof empty, { kind: 'group' }>)).toContain('0')
  })

  it('rejects invalid kind/date and clamps bad or negative counters', () => {
    expect(() => personalCardQuerySchema.parse({ kind: 'other', date: '2026-12-21' })).toThrow()
    expect(() => personalCardQuerySchema.parse({ kind: 'transfer', date: '2026-13-40' })).toThrow()
    expect(() => personalCardQuerySchema.parse({ kind: 'transfer' })).toThrow()

    const odd = personalCardQuerySchema.parse({
      kind: 'transfer',
      date: '2026-12-21',
      inCount: '-5',
      inTotal: 'not-a-number',
      outCount: '999999999999999',
    })
    expect(odd).toMatchObject({ kind: 'transfer', inCount: 0, inTotal: 0, outCount: 0 })
    const svg = renderTransferCardSvg(odd as Extract<typeof odd, { kind: 'transfer' }>)
    expect(svg).toContain('¥0.00')
    expect(svg).toContain('今日没有待确认收款')
  })

  it('supports light theme cards while defaulting to dark', () => {
    const dark = personalCardQuerySchema.parse({ kind: 'transfer', date: '2026-12-21' })
    const light = personalCardQuerySchema.parse({
      kind: 'transfer',
      date: '2026-12-21',
      theme: 'light',
    })
    expect(dark.theme).toBe('dark')
    expect(light.theme).toBe('light')
    const darkSvg = renderTransferCardSvg(dark as Extract<typeof dark, { kind: 'transfer' }>)
    const lightSvg = renderTransferCardSvg(light as Extract<typeof light, { kind: 'transfer' }>)
    expect(darkSvg).toContain('#07111f')
    expect(lightSvg).toContain('#f7fbff')
    expect(lightSvg).toContain('#0f2740')
    expect(lightSvg).not.toContain('#07111f')

    const lightGroup = personalCardQuerySchema.parse({
      kind: 'group',
      date: '2026-12-21',
      theme: 'light',
    })
    const groupSvg = renderGroupCardSvg(lightGroup as Extract<typeof lightGroup, { kind: 'group' }>)
    expect(groupSvg).toContain('个人微信群聊精选')
    expect(groupSvg).toContain('#f7fbff')
    const invalidTheme = personalCardQuerySchema.parse({
      kind: 'group',
      date: '2026-12-21',
      theme: 'neon',
    })
    expect(invalidTheme.theme).toBe('dark')
  })

  it('把卡片文字转为项目字体轮廓，避免 sharp 回退系统字体', () => {
    const input = personalCardQuerySchema.parse({
      kind: 'group',
      date: '2026-12-21',
      groups: '179',
      covered: '80',
      active: '2',
      messages: '30',
      selected: '3',
    })
    const rawSvg = renderGroupCardSvg(input as Extract<typeof input, { kind: 'group' }>)
    const outlined = outlineSvgTexts(rawSvg)
    expect(rawSvg).toContain('<text ')
    expect(outlined).not.toContain('<text ')
    expect(outlined).toContain('aria-label="个人微信群聊精选"')
    expect(outlined).toContain('aria-label="筛出重点"')
    expect((outlined.match(/<path /g) ?? []).length).toBeGreaterThan(
      (rawSvg.match(/<path /g) ?? []).length,
    )
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
