// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
import { describe, expect, it } from 'vitest'
import { businessCardCreateSchema } from '../other/business-card-schema.js'

describe('businessCardCreateSchema', () => {
  it('保留名片编辑页的微信/地址/简介/模板字段，不再被 zod strip', () => {
    const parsed = businessCardCreateSchema.parse({
      name: '李春川',
      title: '创始人',
      company: '智汇 AI',
      phone: '18643389808',
      email: '502319984@qq.com',
      wechat: 'lichunchuan',
      address: '吉林省长春市',
      avatar: 'https://example.com/avatar.png',
      intro: '让每个组织都有自己的 AI 工作台',
      template: 'business',
      isPublic: true,
    })
    expect(parsed.wechat).toBe('lichunchuan')
    expect(parsed.address).toBe('吉林省长春市')
    expect(parsed.intro).toBe('让每个组织都有自己的 AI 工作台')
    expect(parsed.template).toBe('business')
  })

  it('拒绝越界字段和未知模板', () => {
    expect(() =>
      businessCardCreateSchema.parse({ name: 'A', wechat: 'x'.repeat(101) }),
    ).toThrow()
    expect(() =>
      businessCardCreateSchema.parse({ name: 'A', address: 'x'.repeat(301) }),
    ).toThrow()
    expect(() => businessCardCreateSchema.parse({ name: 'A', template: 'fancy' })).toThrow()
  })

  it('空串归一为 undefined，避免清空可选字段时触发格式校验', () => {
    const parsed = businessCardCreateSchema.parse({
      name: 'A',
      phone: '',
      email: '',
      wechat: '',
      address: '',
    })
    expect(parsed.phone).toBeUndefined()
    expect(parsed.email).toBeUndefined()
    expect(parsed.wechat).toBeUndefined()
    expect(parsed.address).toBeUndefined()
  })
})
