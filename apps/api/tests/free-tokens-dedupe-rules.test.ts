// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 免费额度雷达 —— 去重规则钉死用例。
 *
 * 背景：库里曾出现同一家厂商两条记录（Cloudflare Workers AI / Cloudflare、
 * Moonshot AI / 月之暗面 / Kimi (Moonshot) 被写成三家），页面同一份羊毛出现两次。
 * 修法是把归一放进落库那一刻，这组用例保证它以后不会再退回去。
 */
import { describe, it, expect } from 'vitest'
import {
  normalizeProvider,
  activityFingerprint,
  isOfficialHost,
} from '../src/services/free-tokens/rules.js'

describe('normalizeProvider：同一家厂商的不同写法必须归一到唯一名字', () => {
  it('把 freellmapi 的长写法折成官方短名', () => {
    expect(normalizeProvider('Cloudflare Workers AI')).toBe('Cloudflare')
    expect(normalizeProvider('Moonshot AI')).toBe('月之暗面 Kimi')
    expect(normalizeProvider('Kimi (Moonshot)')).toBe('月之暗面 Kimi')
    expect(normalizeProvider('Moonshot AI (Kimi)')).toBe('月之暗面 Kimi')
  })

  it('中文名与英文名指向同一家', () => {
    expect(normalizeProvider('月之暗面')).toBe('月之暗面 Kimi')
    expect(normalizeProvider('智谱')).toBe('智谱 GLM')
    expect(normalizeProvider('百度千帆')).toBe('百度智能云')
    expect(normalizeProvider('通义千问')).toBe('通义千问 Qwen')
    expect(normalizeProvider('硅基流动')).toBe('硅基流动')
    expect(normalizeProvider('SiliconFlow')).toBe('硅基流动')
  })

  it('大小写、首尾空白、连续空格都不影响归一结果', () => {
    expect(normalizeProvider('  CLOUDFLARE   workers ai  ')).toBe('Cloudflare')
    expect(normalizeProvider('OPENAI')).toBe('OpenAI GPT')
  })

  it('没登记过的新厂商原样返回，不瞎猜', () => {
    expect(normalizeProvider('  Some New Vendor  ')).toBe('Some New Vendor')
  })

  it('归一结果是幂等的（重复跑不会继续变形）', () => {
    const once = normalizeProvider('Moonshot AI')
    expect(normalizeProvider(once)).toBe(once)
  })
})

describe('activityFingerprint：措辞变了也不能把同一条羊毛拆成两条', () => {
  const url = 'https://example.com/pricing'

  it('额度数字相同、措辞不同，指纹必须一致', () => {
    expect(activityFingerprint('Cloudflare', url, '前 5 张图片免费', '图片免费')).toBe(
      activityFingerprint('Cloudflare', url, '前 5 张图片输入免费', '输入免费'),
    )
  })

  it('厂商别名先归一再参与指纹，两种写法算出同一指纹', () => {
    expect(activityFingerprint(normalizeProvider('Moonshot AI'), url, '送 15 元', 'A')).toBe(
      activityFingerprint(normalizeProvider('Kimi (Moonshot)'), url, '送 15 元', 'B'),
    )
  })

  it('一个数字都没有时退回标题前十字，不同活动不会被并成一条', () => {
    const a = activityFingerprint('X', url, '免费体验', '免费体验')
    const b = activityFingerprint('X', url, '免费试用', '免费试用')
    expect(a).not.toBe(b)
  })

  it('同厂商同页面同额度，重复调用结果稳定', () => {
    const fp = activityFingerprint('Groq', url, '每天 1000 次', '免费额度')
    expect(activityFingerprint('Groq', url, '每天 1000 次', '免费额度')).toBe(fp)
  })
})

describe('isOfficialHost：官方域名判定（含子域，忽略 www 前缀）', () => {
  it('官方主域与子域都算官方', () => {
    expect(isOfficialHost('https://openai.com/pricing')).toBe(true)
    expect(isOfficialHost('https://platform.openai.com/account/limits')).toBe(true)
    expect(isOfficialHost('https://www.openai.com/')).toBe(true)
  })

  it('社区与博客页面不算官方', () => {
    expect(isOfficialHost('https://randomblog.example.com/post')).toBe(false)
  })

  it('不是 URL 的字符串直接判否，不抛异常', () => {
    expect(isOfficialHost('not-a-url')).toBe(false)
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
