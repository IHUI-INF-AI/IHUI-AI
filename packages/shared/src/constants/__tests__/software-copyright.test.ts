// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, expect, it } from 'vitest'
import { SOFTWARE_COPYRIGHT } from '../software-copyright'

describe('SOFTWARE_COPYRIGHT', () => {
  it('与国家版权局计算机软件著作权登记证书证面关键字段一致', () => {
    expect(SOFTWARE_COPYRIGHT.softwareName).toBe('AI丨智汇社软件')
    expect(SOFTWARE_COPYRIGHT.shortName).toBe('AI丨智汇社')
    expect(SOFTWARE_COPYRIGHT.version).toBe('V1.0')
    expect(SOFTWARE_COPYRIGHT.registrationNumber).toBe('2025SR1904590')
    expect(SOFTWARE_COPYRIGHT.certificateNumber).toBe('软著登字第16560788号')
    expect(SOFTWARE_COPYRIGHT.owner).toBe('吉林省爱智汇人工智能科技有限公司')
    expect(SOFTWARE_COPYRIGHT.acquisition).toBe('原始取得')
    expect(SOFTWARE_COPYRIGHT.rightsScope).toBe('全部权利')
    expect(SOFTWARE_COPYRIGHT.registrationDateText).toBe('2025年09月29日')
    expect(SOFTWARE_COPYRIGHT.authority).toBe('中华人民共和国国家版权局')
  })

  it('提供中国版权保护中心公开核验入口与官网亮证图', () => {
    expect(SOFTWARE_COPYRIGHT.verifyUrl).toBe('https://register.ccopyright.com.cn/query.html')
    expect(SOFTWARE_COPYRIGHT.scanPath).toBe('/legal/software-copyright-certificate.webp')
    expect(SOFTWARE_COPYRIGHT.scanWidth).toBe(1200)
    expect(SOFTWARE_COPYRIGHT.scanHeight).toBe(1624)
  })
})
