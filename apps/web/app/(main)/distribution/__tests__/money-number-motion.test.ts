import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

const ROOT = resolve(__dirname, '../../../../../..')

function read(rel: string): string {
  return readFileSync(resolve(ROOT, rel), 'utf8')
}

const WEB_PAGES = [
  'apps/web/app/(main)/distribution/PageClient.tsx',
  'apps/web/app/(main)/distribution/commission/PageClient.tsx',
  'apps/web/app/(main)/distribution/company/page.tsx',
  'apps/web/app/(main)/distribution/team/page.tsx',
] as const

describe('分销域涉钱统计卡统一金额动效', () => {
  it.each(WEB_PAGES)('%s 用唯一 MoneyNumberText 涉钱档渲染汇总金额', (rel) => {
    const src = read(rel)
    expect(src).toContain("import { MoneyNumberText } from '@/components/common/MoneyNumberText'")
    expect(src).toContain('formatYuanMoneyNumber')
    expect(src).toContain('formatYuanMoneyNumberCount')
    expect(src).toContain('tone="money"')
  })

  it('RN 提现记录屏汇总金额用唯一 MoneyNumberText 涉钱档', () => {
    const src = read('apps/mobile-rn/src/screens/WithdrawalRecordsScreen.tsx')
    expect(src).toContain('MoneyNumberText')
    expect(src).toContain('moneyNumberFormatMoney')
    expect(src).toContain('moneyNumberFormatMoneyCount')
    expect(src).toContain('value={summary.totalWithdrawn}')
    expect(src).toContain('value={summary.pendingAmount}')
    expect(src.match(/tone="money"/g)?.length).toBe(2)
    expect(src).not.toContain('yuan(summary.totalWithdrawn)')
    expect(src).not.toContain('yuan(summary.pendingAmount)')
  })

  it('展示币种换算出口提供供动画复用的单一格式化函数', () => {
    const src = read('apps/web/src/lib/display-currency.ts')
    expect(src).toContain('export function formatYuanMoneyNumber(')
    expect(src).toContain('export function formatYuanMoneyNumberCount(')
  })
})