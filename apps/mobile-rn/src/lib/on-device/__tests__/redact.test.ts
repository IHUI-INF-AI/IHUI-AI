// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, expect, it } from 'vitest'
import { redactText } from '../redact'

const ID_CARD = '11010519491231002X'
const BANK_CARD = '4111111111111111'

describe('redactText', () => {
  it('身份证号默认掩码,保留前 3 后 4', () => {
    const result = redactText(`我的身份证是 ${ID_CARD}`)
    expect(result.changed).toBe(true)
    expect(result.text).toBe('我的身份证是 110***********002X')
    expect(result.hits).toEqual([{ kind: 'id_card', count: 1 }])
  })

  it('Luhn 有效的银行卡掩码,保留前 4 后 4', () => {
    const result = redactText(`卡号 ${BANK_CARD}`)
    expect(result.text).toBe('卡号 4111********1111')
    expect(result.hits).toEqual([{ kind: 'bank_card', count: 1 }])
  })

  it('Luhn 不通过的 16 位数字不掩码(避免订单号误伤)', () => {
    const result = redactText('订单号 1234567890123456')
    expect(result.text).toBe('订单号 1234567890123456')
    expect(result.changed).toBe(false)
    expect(result.hits).toEqual([])
  })

  it('手机号默认只统计不掩码', () => {
    const result = redactText('我的手机号 13812345678')
    expect(result.text).toBe('我的手机号 13812345678')
    expect(result.hits).toEqual([{ kind: 'phone', count: 1 }])
    expect(result.changed).toBe(false)
  })

  it('开启 maskPhone 后手机号掩码', () => {
    const result = redactText('我的手机号 13812345678', { maskPhone: true })
    expect(result.text).toBe('我的手机号 138****5678')
    expect(result.changed).toBe(true)
  })

  it('邮箱默认不掩码,开启后掩码', () => {
    const off = redactText('邮箱 li.chunchuan@example.com')
    expect(off.text).toBe('邮箱 li.chunchuan@example.com')
    expect(off.hits).toEqual([{ kind: 'email', count: 1 }])
    const on = redactText('邮箱 li.chunchuan@example.com', { maskEmail: true })
    expect(on.text).toBe('邮箱 l***@example.com')
  })

  it('空文本不产生任何变化', () => {
    expect(redactText('')).toEqual({ text: '', hits: [], changed: false })
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
