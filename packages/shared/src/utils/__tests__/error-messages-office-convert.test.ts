// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌​‍‍​‌​​‌‌‌‌‍‍​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, expect, it } from 'vitest'

import { toUserFriendlyMessage } from '../error-messages'

/**
 * 旧版 Office / OpenDocument 转 PDF 预览或可编辑副本(转换器族)的错误文案档位。
 * 后端 `OFFICE_CONVERT_UNSUPPORTED / TOO_LARGE / UNAVAILABLE / TIMEOUT / FAILED`
 * 与 415 状态码此前在共享错误表里缺档,会落通用兜底;这里钉住细分语义。
 */
describe('OFFICE_CONVERT_* 错误档位文案', () => {
  const cases: Array<[string, string, string]> = [
    ['OFFICE_CONVERT_UNSUPPORTED', '暂不支持该文件格式转换', 'This file format cannot be converted'],
    ['OFFICE_CONVERT_TOO-LARGE', '文件超过 50MB,无法转换', 'File exceeds the 50MB conversion limit'],
    ['OFFICE_CONVERT_UNAVAILABLE', '文档转换器暂不可用,请稍后重试', 'Document converter unavailable, please try again later'],
    ['OFFICE_CONVERT_TIMEOUT', '文档转换超时,请稍后重试', 'Document conversion timed out, please try again later'],
    ['OFFICE_CONVERT_FAILED', '文档转换失败,请稍后重试', 'Document conversion failed, please try again later'],
  ]

  for (const [errorCode, zh, en] of cases) {
    it(`中文:${errorCode}`, () => {
      expect(toUserFriendlyMessage({ errorCode, message: 'raw' })).toBe(zh)
    })
    it(`英文:${errorCode}`, () => {
      expect(toUserFriendlyMessage({ errorCode, message: 'raw' }, 'en')).toBe(en)
    })
  }

  it('errorCode 优先于 HTTP 状态码(UNAVAILABLE 不被 503 通用文案覆盖)', () => {
    expect(toUserFriendlyMessage({ errorCode: 'OFFICE_CONVERT_UNAVAILABLE', status: 503 })).toBe(
      '文档转换器暂不可用,请稍后重试',
    )
    expect(
      toUserFriendlyMessage({ errorCode: 'OFFICE_CONVERT_UNAVAILABLE', status: 503 }, 'en'),
    ).toBe('Document converter unavailable, please try again later')
  })

  it('415 状态码映射到暂不支持的格式', () => {
    expect(toUserFriendlyMessage({ status: 415 })).toBe('暂不支持该文件格式')
    expect(toUserFriendlyMessage({ status: 415 }, 'en')).toBe('Unsupported file format')
  })
})
