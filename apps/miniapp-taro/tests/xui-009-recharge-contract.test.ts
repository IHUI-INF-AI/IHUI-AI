// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠


//
// XUI-009 夹具:小程序充值(旧充值/中转壳已删除，只保留后端下单契约)
//   ① 充值必须带 orderType=2(缺省 0 ⇒ 后端不按充值入账)；
//   ② 微信下单 amount 单位为分；
//   ③ 旧充值页与 top-up 中转页不得回流。
import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

const ROOT = resolve(__dirname, '..')

describe('XUI-009 小程序充值契约', () => {
  it('充值下单固定 orderType=2 且支付金额按元/分换算', () => {
    const purchase = readFileSync(resolve(ROOT, 'src/pkg-shop/purchase/index.tsx'), 'utf8')
    expect(purchase).toContain('createAlipayMiniappPayment({')
    expect(purchase).toMatch(/orderType:\s*2/)
    const pay = readFileSync(resolve(ROOT, 'src/pkg-shop/pay/index.tsx'), 'utf8')
    expect(pay).toMatch(/amount:\s*finalAmount\s*\/\s*100/)
  })

  it('旧充值页与 top-up 中转页已移除', () => {
    for (const rel of [
      'src/pkg-shop/wallet/recharge/index.tsx',
      'src/pkg-shop/wallet/top-up/index.tsx',
    ]) {
      expect(existsSync(resolve(ROOT, rel)), rel).toBe(false)
    }
  })
})
