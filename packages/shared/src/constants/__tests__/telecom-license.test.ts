// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, expect, it } from 'vitest'
import { TELECOM_LICENSE } from '../telecom-license'

describe('TELECOM_LICENSE', () => {
  it('与增值电信业务经营许可证证面关键字段一致', () => {
    expect(TELECOM_LICENSE.number).toBe('吉B2-20250156')
    expect(TELECOM_LICENSE.name).toBe('吉林省爱智汇人工智能科技有限公司')
    expect(TELECOM_LICENSE.authority).toBe('吉林省通信管理局')
    expect(TELECOM_LICENSE.issuedAtText).toBe('2025年08月08日')
    expect(TELECOM_LICENSE.validUntilText).toBe('2030年08月08日')
    expect(TELECOM_LICENSE.serviceScope).toContain('信息服务业务（仅限互联网信息服务）')
    expect(TELECOM_LICENSE.serviceScope).toContain('不含信息搜索查询服务、信息即时交互服务')
  })

  it('提供工信部公开核验入口与官网亮证图', () => {
    expect(TELECOM_LICENSE.verifyUrl).toBe('https://dxzhgl.miit.gov.cn/')
    expect(TELECOM_LICENSE.scanPath).toBe('/legal/telecom-business-license.webp')
    expect(TELECOM_LICENSE.scanWidth).toBe(1200)
    expect(TELECOM_LICENSE.scanHeight).toBe(1652)
  })
})
