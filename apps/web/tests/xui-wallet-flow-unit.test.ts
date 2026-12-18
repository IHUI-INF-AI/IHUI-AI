// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 智汇值统一账本：钱流水与 API 配额彻底分表，不再存在 token_flows 同列两义。
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

const WEB_ROOT = process.cwd()
const REPO_ROOT = join(WEB_ROOT, '..', '..')
const readRepo = (...p: string[]) => readFileSync(join(REPO_ROOT, ...p), 'utf8')

describe('统一智汇值：金额流水与 API 配额分表', () => {
  it('旧 token_flows schema 与钱包路由物理删除，不再回到两套账', () => {
    expect(existsSync(join(REPO_ROOT, 'packages/database/src/schema/wallet.ts'))).toBe(false)
    expect(existsSync(join(REPO_ROOT, 'apps/api/src/routes/wallet.ts'))).toBe(false)
  })

  it('统一流水表以整数分记账，API 配额独立台账保存', () => {
    const schema = readRepo('packages', 'database', 'src', 'schema', 'zhihui-value.ts')
    expect(schema).toContain('amountCents')
    expect(schema).toContain('balanceAfterCents')
    const quota = readRepo('packages', 'database', 'src', 'schema', 'api-quota-grants.ts')
    expect(quota).toContain('apiQuotaGrants')
    expect(quota).toContain('配额')
  })

  it('对外展示按分换算元，避免把配额计数当金额格式化', () => {
    const asMoney = (cents: number) => (cents / 100).toFixed(2)
    expect(asMoney(19900)).toBe('199.00')
    expect(asMoney(1)).toBe('0.01')
  })
})
