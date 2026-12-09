// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 票据收件箱守护单测(2026-12-08 立)。
 *
 * 钉的是「票源自动入库」的最后一段:文件落地 → 扫描 → 解析 → 入库 → 归档。
 * 入库服务被 mock,不连库;目录用临时目录,不读真实 env、不联网。
 */
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

vi.hoisted(() => {
  process.env.DATABASE_URL ??= 'postgresql://test:test@localhost:5432/test'
  process.env.JWT_SECRET ??= 'test-jwt-secret-for-vitest-at-least-32-chars'
  process.env.NODE_ENV = 'test'
})

vi.mock('../src/services/fin-accounting/invoice-service.js', () => ({
  importInvoices: vi.fn(async () => ({ imported: ['test-invoice-id'], skipped: [], failed: [] })),
  linkInvoiceToVoucher: vi.fn(async () => undefined),
}))
vi.mock('../src/services/fin-accounting/bank-service.js', () => ({
  importStatements: vi.fn(async () => ({ created: 2, skipped: 0, total: 2 })),
  listBankAccounts: vi.fn(async () => []),
}))
vi.mock('../src/services/fin-accounting/invoice-auto-voucher.js', () => ({
  autoVoucherForInvoices: vi.fn(async () => ({ created: ['test-voucher-id'], failed: [] })),
}))

import { importInvoices } from '../src/services/fin-accounting/invoice-service.js'
import { importStatements } from '../src/services/fin-accounting/bank-service.js'
import { runFinInvoiceInboxOnce } from '../src/workers/fin-invoice-inbox-worker.js'

const EINVOICE = `<?xml version="1.0" encoding="UTF-8"?>
<EInvoice>
  <EInvoiceData>
    <SellerInformation><SellerName>长春示例科技有限公司</SellerName></SellerInformation>
    <BuyerInformation><BuyerName>智汇AI测试有限公司</BuyerName></BuyerInformation>
    <BasicInformation>
      <TotalAmWithoutTax>10000.00</TotalAmWithoutTax>
      <TotalTaxAm>1300.00</TotalTaxAm>
      <TotalTax-includedAmount>11300.00</TotalTax-includedAmount>
      <InvoiceNumber>24112000000012345678</InvoiceNumber>
      <IssueTime>2026-11-05</IssueTime>
    </BasicInformation>
    <IssuItemInformation><ItemName>技术服务费</ItemName><TaxRate>0.13</TaxRate></IssuItemInformation>
  </EInvoiceData>
</EInvoice>`

const logger = {
  info: vi.fn(),
  warn: vi.fn(),
  error: vi.fn(),
  debug: vi.fn(),
} as never

let dir = ''

function writeFile(sub: string, name: string, content: string) {
  const p = path.join(dir, sub, name)
  fs.mkdirSync(path.dirname(p), { recursive: true })
  fs.writeFileSync(p, content, 'utf8')
  return p
}

beforeEach(() => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ihui-fin-inbox-'))
  vi.clearAllMocks()
})

afterEach(() => {
  fs.rmSync(dir, { recursive: true, force: true })
})

describe('runFinInvoiceInboxOnce', () => {
  it('进项 XML 解析入库后归档到 done/input', async () => {
    const file = writeFile('input', 'a.xml', EINVOICE)
    await runFinInvoiceInboxOnce({ dir, ledgerId: 'led-1', bankAccountId: null, intervalMs: 300000 }, logger)

    expect(importInvoices).toHaveBeenCalledTimes(1)
    const [ledgerId, invoices] = vi.mocked(importInvoices).mock.calls[0]!
    expect(ledgerId).toBe('led-1')
    expect(invoices[0]!.invoiceNo).toBe('24112000000012345678')
    expect(fs.existsSync(file)).toBe(false)
    const done = fs.readdirSync(path.join(dir, 'done', 'input'))
    expect(done).toHaveLength(1)
  })

  it('解析不出的 XML 进 failed 并在旁边写原因', async () => {
    const file = writeFile('output', 'bad.xml', '<not-an-invoice>')
    await runFinInvoiceInboxOnce({ dir, ledgerId: 'led-1', bankAccountId: null, intervalMs: 300000 }, logger)

    expect(importInvoices).not.toHaveBeenCalled()
    expect(fs.existsSync(file)).toBe(false)
    const failed = fs.readdirSync(path.join(dir, 'failed'))
    expect(failed.some((n) => n.endsWith('.reason.txt'))).toBe(true)
  })

  it('未配银行账户时 bank 目录原样不动', async () => {
    const file = writeFile('bank', 's.csv', '交易日期,收/支,金额\n2026-11-01,收入,1000.00\n')
    await runFinInvoiceInboxOnce({ dir, ledgerId: 'led-1', bankAccountId: null, intervalMs: 300000 }, logger)

    expect(importStatements).not.toHaveBeenCalled()
    expect(fs.existsSync(file)).toBe(true)
  })

  it('配了银行账户时流水入库并归档', async () => {
    const file = writeFile('bank', 's.csv', '交易日期,收/支,金额,对方户名,摘要\n2026-11-01,收入,1000.00,张三,货款\n')
    await runFinInvoiceInboxOnce({ dir, ledgerId: 'led-1', bankAccountId: 'acct-1', intervalMs: 300000 }, logger)

    expect(importStatements).toHaveBeenCalledTimes(1)
    const [ledgerId, accountId, rows] = vi.mocked(importStatements).mock.calls[0]!
    expect(ledgerId).toBe('led-1')
    expect(accountId).toBe('acct-1')
    expect(rows).toHaveLength(1)
    expect(fs.existsSync(file)).toBe(false)
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
