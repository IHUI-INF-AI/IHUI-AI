// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

const root = join(__dirname, '..')
const read = (rel: string) => readFileSync(join(root, rel), 'utf8')

describe('官网备案公示', () => {
  it('页脚同时公示网站 ICP 备案号与公安联网备案号，并外链官方平台', () => {
    const footer = read('src/components/marketing/SiteFooter.tsx')
    expect(footer).toContain("from '@ihui/shared/constants/website-filing'")
    expect(footer).toContain('WEBSITE_FILING.icpSuffix')
    expect(footer).toContain('WEBSITE_FILING.icpVerifyUrl')
    expect(footer).toContain('WEBSITE_FILING.publicSecurityNumber')
    expect(footer).toContain('WEBSITE_FILING.publicSecurityVerifyUrl')
    expect(footer).toContain('/footer/erweima/footer-icp.png')
    expect(footer).toContain('/footer/erweima/footer-icon-1.png')
  })

  it('站内备案页使用网站备案号 -2，不混用 App 备案号 -7A', () => {
    const page = read('app/(main)/settings/icp-record/PageClient.tsx')
    expect(page).not.toContain('-7A')
    expect(page).toContain('WEBSITE_FILING.icpNumber')
    expect(page).toContain('WEBSITE_FILING.publicSecurityNumber')
    expect(page).toContain('WEBSITE_FILING.publicSecurityVerifyUrl')
  })

  it('售卖页经营公示与英文定价页同步补齐公安联网备案号', () => {
    const disclosure = read('src/components/commerce/commerce-disclosure.tsx')
    expect(disclosure).toContain('WEBSITE_FILING.publicSecurityNumber')
    expect(disclosure).toContain('WEBSITE_FILING.publicSecurityVerifyUrl')
    const enPricing = read('app/en/pricing/page.tsx')
    expect(enPricing).toContain('WEBSITE_FILING.publicSecurityNumber')
    expect(enPricing).toContain('WEBSITE_FILING.icpNumber')
  })
})
