// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, expect, it } from 'vitest'

import {
  buildMedicalGatewayBody,
  buildMedicalRefreshBody,
  decryptMedicalEncryptedPayload,
  encryptMedicalPayload,
  unwrapMedicalRefreshResponse,
  verifyMedicalSm2SignatureBase64,
} from '../src/services/official-channel/medical-gateway-crypto.js'

describe('medical gateway crypto', () => {
  it('构造与官方前端一致的 SM4+SM2 刷新信封', () => {
    const built = buildMedicalRefreshBody('refresh-token-for-test', 1797913629000)
    const parsed = JSON.parse(built.body) as {
      data: {
        appCode: string
        version: string
        timestamp: number
        encType: string
        signType: string
        signData: string
        encData: string
      }
    }
    expect(parsed.data).toMatchObject({
      appCode: 'c2bc4c0e9c0b4a08836600c862fa2103',
      version: '1.0.0',
      timestamp: 1797913629,
      encType: 'SM4',
      signType: 'SM2',
    })
    expect(parsed.data.encData).toMatch(/^[0-9A-F]+$/)
    expect(Buffer.from(parsed.data.signData, 'base64')).toHaveLength(64)
    expect(Buffer.from(parsed.data.signData, 'base64').toString('hex')).not.toBe('0'.repeat(128))
    expect(verifyMedicalSm2SignatureBase64(built.signString, parsed.data.signData)).toBe(true)
    expect(verifyMedicalSm2SignatureBase64(`${built.signString}x`, parsed.data.signData)).toBe(
      false,
    )
    expect(decryptMedicalEncryptedPayload(parsed.data.encData)).toEqual({
      refreshToken: 'refresh-token-for-test',
    })
  })

  it('往返加密医保请求载荷', () => {
    const payload = { accessToken: 'a-token-with-中文', refreshToken: 'r-token', extra: 1 }
    const cipherHex = encryptMedicalPayload(payload)
    expect(cipherHex).not.toContain('a-token')
    expect(decryptMedicalEncryptedPayload(cipherHex)).toEqual(payload)
  })

  it('构造不包外层 data 的官方用户信息查询信封', () => {
    const built = buildMedicalGatewayBody({}, 1797913629000, { wrapInData: false })
    const parsed = JSON.parse(built.body) as Record<string, unknown>
    expect(parsed.data).toBeUndefined()
    expect(parsed).toMatchObject({
      appCode: 'c2bc4c0e9c0b4a08836600c862fa2103',
      version: '1.0.0',
      timestamp: 1797913629,
      encType: 'SM4',
      signType: 'SM2',
    })
    expect(typeof parsed.encData).toBe('string')
    expect(typeof parsed.signData).toBe('string')
    expect(decryptMedicalEncryptedPayload(String(parsed.encData))).toEqual({})
    expect(verifyMedicalSm2SignatureBase64(built.signString, String(parsed.signData))).toBe(true)
  })

  it('解开官方 SM4 加密响应信封并保留外层状态', () => {
    const inner = { accessToken: 'next-access', refreshToken: 'next-refresh' }
    const cipherHex = encryptMedicalPayload(inner)
    const unwrapped = unwrapMedicalRefreshResponse({
      code: '0000',
      message: 'success',
      data: { encType: 'SM4', encData: cipherHex },
    })
    expect(unwrapped).toEqual({ code: '0000', message: 'success', data: inner })
    const plain = { code: 200, data: { accessToken: 'x', refreshToken: 'y' } }
    expect(unwrapMedicalRefreshResponse(plain)).toEqual(plain)
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
