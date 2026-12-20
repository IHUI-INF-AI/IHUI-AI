// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, expect, it } from 'vitest'
import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'

const ROOT = resolve(__dirname, '../../..')
const read = (rel: string): string => readFileSync(resolve(ROOT, rel), 'utf8')

const RECHARGE_ENTRIES = [
  'apps/mobile-rn/src/screens/WalletScreen.tsx',
  'apps/mobile-rn/src/screens/ProfileScreen.tsx',
  'apps/mobile-rn/src/screens/AgentScreen.tsx',
  'apps/mobile-rn/src/screens/ChatScreen.tsx',
  'apps/mobile-rn/src/screens/SubPackageIndexScreen.tsx',
  'apps/mobile-rn/src/screens/TokenValueScreen.tsx',
]

describe('RN 充值页与 Web 统一购买页收敛(单一实现)', () => {
  it('旧 AppTopup 路由仅为统一购买页充值 Tab 的兼容别名,不再挂旧充值界面', () => {
    const nav = read('apps/mobile-rn/src/navigation/RootNavigator.tsx')
    expect(nav).not.toContain("from '../screens/AppTopupScreen'")
    expect(existsSync(resolve(ROOT, 'apps/mobile-rn/src/screens/AppTopupScreen.tsx'))).toBe(false)
    expect(nav).toMatch(
      /name="AppTopup"[\s\S]{0,120}component=\{PurchaseScreen\}[\s\S]{0,120}initialParams=\{\{ tab: 'topup' \}\}/,
    )
  })

  it('充值入口一律进 Purchase 的 topup 页签(对齐 Web /purchase?tab=topup)', () => {
    for (const rel of RECHARGE_ENTRIES) {
      const src = read(rel)
      expect(src, `${rel} 不应再跳旧 AppTopup`).not.toContain("'AppTopup'")
      expect(src, `${rel} 应直接进统一购买页充值 Tab`).toMatch(
        /(?:navigate|onNavigate)\('Purchase',\s*\{\s*tab:\s*'topup'\s*\}\)/,
      )
    }
  })

  it('Web 与 RN 充值下单逻辑共用 @ihui/shared/utils/topup,不再各写一份', () => {
    const web = read('apps/web/app/(main)/purchase/TopupTab.tsx')
    const rn = read('apps/mobile-rn/src/screens/PurchaseScreen.tsx')
    for (const src of [web, rn]) {
      expect(src).toContain('@ihui/shared/utils/topup')
      expect(src).not.toMatch(/\/api\/payments\/(?:wechat\/native|alipay\/create)\?amount=\$\{/)
    }
  })

  it('RN 统一充值页保留旧页真实功能:微信 APP 支付、结果页、智汇值余额,不恢复旧硬编码档位', () => {
    const rn = read('apps/mobile-rn/src/screens/PurchaseScreen.tsx')
    expect(rn).toContain('useWechatPayment')
    expect(rn).toMatch(/orderType:\s*2/)
    expect(rn).toContain("navigation.navigate('TopupSuccess'")
    expect(rn).toContain("navigation.navigate('TopupFail'")
    expect(rn).toContain('getTokenBalance')
    expect(rn).toContain("t('tokenValue.balanceLabel')")
    expect(rn).not.toContain('TOPUP_TIERS')
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
