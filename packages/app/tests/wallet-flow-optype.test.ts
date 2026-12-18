// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 智汇值统一账本：共享钱包屏直接消费整数分字段，不再维护旧 opType 正负映射。
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

const APP_ROOT = process.cwd()
const REPO_ROOT = join(APP_ROOT, '..', '..')
const read = (...p: string[]) => readFileSync(join(REPO_ROOT, ...p), 'utf8')

const SHARED_SCREEN = ['packages', 'app', 'src', 'features', 'wallet', 'WalletScreen.tsx']

describe('智汇值共享钱包屏单源', () => {
  it('共享屏以 amountCents / balanceAfterCents 为唯一流水语义，不再保留 opType 映射', () => {
    const src = read(...SHARED_SCREEN)
    expect(src).toContain('item.amountCents')
    expect(src).toContain('item.balanceAfterCents')
    expect(src).toContain('fenToYuan')
    expect(src).not.toContain('POSITIVE_OP_TYPES')
    expect(src).not.toContain('resolveWalletFlowMeta')
    expect(src).not.toMatch(/OP_TYPE_KEY\s*:/)
  })

  it('RN 宿主不自己判断正负号，只把数据交给共享屏', () => {
    const src = read('apps', 'mobile-rn', 'src', 'screens', 'WalletScreen.tsx')
    expect(src).toContain('WalletScreen as SharedWalletScreen')
    expect(src).toContain('amountCents')
    expect(src).not.toContain('POSITIVE_OP_TYPES')
    expect(src).not.toMatch(/opType\s*===\s*\d\s*[?:]/)
  })

  it('小程序腿沿用共享屏壳，不自己写旧 opType 映射', () => {
    const src = read('apps', 'miniapp-taro', 'src', 'pkg-shop', 'wallet', 'index.tsx')
    expect(src).toContain('@rn-shells/WalletScreen')
    expect(src).not.toContain('POSITIVE_OP_TYPES')
    expect(src).not.toMatch(/opType\s*===\s*\d\s*[?:]/)
  })
})
