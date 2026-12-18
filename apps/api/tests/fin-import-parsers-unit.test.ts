// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, expect, it } from 'vitest'

import { parseEInvoiceXml, parseEInvoiceXmlBatch } from '../src/services/fin-accounting/invoice-xml-parser.js'
import {
  normalizeTxnDate,
  parseBankStatementText,
  parseMoneyCell,
  splitDelimited,
} from '../src/services/fin-accounting/bank-statement-parser.js'

/**
 * 票源/流水解析单测(2026-12-08 立)。
 * 钉的是"零成本取数"这条线的确定性:数电票 XML 摊平、网银文本表头识别。
 * 不连库、不联网。
 */

const EINVOICE = `<?xml version="1.0" encoding="UTF-8"?>
<EInvoice>
  <Header><EIid>24112000000012345678</EIid><Version>0.32</Version></Header>
  <EInvoiceData>
    <SellerInformation>
      <SellerIdNum>91220100MA0XXXXX1A</SellerIdNum>
      <SellerName>长春示例科技有限公司</SellerName>
    </SellerInformation>
    <BuyerInformation>
      <BuyerIdNum>91220100MA0YYYYY2B</BuyerIdNum>
      <BuyerName>智汇AI测试有限公司</BuyerName>
    </BuyerInformation>
    <BasicInformation>
      <TotalAmWithoutTax>10000.00</TotalAmWithoutTax>
      <TotalTaxAm>1300.00</TotalTaxAm>
      <TotalTax-includedAmount>11300.00</TotalTax-includedAmount>
      <InvoiceNumber>24112000000012345678</InvoiceNumber>
      <IssueTime>2026-11-05</IssueTime>
    </BasicInformation>
    <IssuItemInformation>
      <ItemName>技术服务费</ItemName>
      <Amount>10000.00</Amount>
      <TaxRate>0.13</TaxRate>
      <TaxAmount>1300.00</TaxAmount>
    </IssuItemInformation>
  </EInvoiceData>
</EInvoice>`

describe('parseEInvoiceXml', () => {
  it('数电票字段齐全时逐项落位', () => {
    const { invoice, warnings } = parseEInvoiceXml(EINVOICE, { direction: 'input' })
    expect(invoice).toMatchObject({
      invoiceNo: '24112000000012345678',
      invoiceDate: '2026-11-05',
      period: '2026-11',
      sellerName: '长春示例科技有限公司',
      sellerTaxNo: '91220100MA0XXXXX1A',
      buyerName: '智汇AI测试有限公司',
      buyerTaxNo: '91220100MA0YYYYY2B',
      amountExclTax: '10000.00',
      taxAmount: '1300.00',
      totalAmount: '11300.00',
      taxRate: '0.1300',
      invoiceType: 'electronic',
      direction: 'input',
    })
    expect(warnings).toEqual([])
  })

  it('税额缺失时按 价税合计−不含税 求出,并留痕', () => {
    const xml = EINVOICE.replace('      <TotalTaxAm>1300.00</TotalTaxAm>\n', '')
    const { invoice, warnings } = parseEInvoiceXml(xml, { direction: 'input' })
    expect(invoice.taxAmount).toBe('1300.00')
    expect(warnings.join('')).toMatch(/税额按 价税合计−不含税/)
  })

  it('旧票只有金额+税率时按 不含税×税率 求税额', () => {
    const xml = EINVOICE.replace('      <TotalTaxAm>1300.00</TotalTaxAm>\n', '').replace(
      '      <TotalTax-includedAmount>11300.00</TotalTax-includedAmount>\n',
      '',
    )
    const { invoice, warnings } = parseEInvoiceXml(xml, { direction: 'input' })
    expect(invoice.taxAmount).toBe('1300.00')
    expect(invoice.totalAmount).toBe('11300.00')
    expect(warnings.join('')).toMatch(/不含税×税率/)
  })

  it('缺票号直接拒绝,不生成半张票', () => {
    const xml = EINVOICE.replace(/<InvoiceNumber>.*<\/InvoiceNumber>/g, '')
    expect(() => parseEInvoiceXml(xml, { direction: 'input' })).toThrowError(/取不到发票号码/)
  })

  it('开票日期非法时报错点名', () => {
    const xml = EINVOICE.replace('<IssueTime>2026-11-05</IssueTime>', '<IssueTime>2026-13-99</IssueTime>')
    expect(() => parseEInvoiceXml(xml, { direction: 'input' })).toThrowError(/无法归一化/)
  })

  it('票号位数异常只告警不拦', () => {
    const xml = EINVOICE.replace(/24112000000012345678/g, '1234567')
    const { invoice, warnings } = parseEInvoiceXml(xml, { direction: 'input' })
    expect(invoice.invoiceNo).toBe('1234567')
    expect(warnings.join('')).toMatch(/8\/20 位/)
  })

  it('专用票识别为 electronic_special', () => {
    const xml = EINVOICE.replace('<EInvoice>', '<EInvoice>').replace(
      '<EInvoiceData>',
      '<EInvoiceData><InvoiceType>增值税专用发票</InvoiceType>',
    )
    const { invoice } = parseEInvoiceXml(xml, { direction: 'output' })
    expect(invoice.invoiceType).toBe('electronic_special')
    expect(invoice.direction).toBe('output')
  })
})

describe('parseEInvoiceXmlBatch', () => {
  it('单票坏不影响同批其余票,坏票写明原因', () => {
    const bad = EINVOICE.replace(/<InvoiceNumber>.*<\/InvoiceNumber>/g, '')
    const r = parseEInvoiceXmlBatch(
      [
        { name: 'good.xml', xml: EINVOICE },
        { name: 'bad.xml', xml: bad },
      ],
      { direction: 'input' },
    )
    expect(r.invoices).toHaveLength(1)
    expect(r.skipped).toEqual([{ name: 'bad.xml', reason: expect.stringContaining('发票号码') }])
  })
})

describe('splitDelimited', () => {
  it('引号内的逗号与转义引号不拆列', () => {
    const rows = splitDelimited('a,b\n"x,1","y""2"\n', ',')
    expect(rows).toEqual([
      ['a', 'b'],
      ['x,1', 'y"2'],
    ])
  })
})

describe('parseMoneyCell / normalizeTxnDate', () => {
  it('千分位与货币符号剥离,括号为负', () => {
    expect(parseMoneyCell('¥1,234.56')).toBe(123456)
    expect(parseMoneyCell('(100.00)')).toBe(-10000)
    expect(parseMoneyCell('abc')).toBeNull()
  })
  it('三种日期写法归一', () => {
    expect(normalizeTxnDate('2026-11-01')).toBe('2026-11-01')
    expect(normalizeTxnDate('2026/11/01 09:30:00')).toBe('2026-11-01')
    expect(normalizeTxnDate('20261101')).toBe('2026-11-01')
    expect(normalizeTxnDate('2026-02-30')).toBeNull()
  })
})

describe('parseBankStatementText', () => {
  const 工行 = `交易日期,摘要,对方户名,交易金额,账户余额,交易流水号
2026-11-01,货款,长春甲公司,"1,000.00",5000.00,SN001
2026-11-02,付款,长春乙公司,-200.00,4800.00,SN002
2026-11-30,合计,,800.00,,`

  it('无收付列时按金额符号判方向,合计行跳过', () => {
    const r = parseBankStatementText(工行)
    expect(r.rows).toHaveLength(2)
    expect(r.rows[0]).toMatchObject({ txnDate: '2026-11-01', direction: 'in', amount: '1000.00', balance: '5000.00', counterparty: '长春甲公司', serialNo: 'SN001' })
    expect(r.rows[1]).toMatchObject({ direction: 'out', amount: '200.00' })
    expect(r.skipped.some((s) => /合计/.test(s.reason))).toBe(true)
  })

  it('收入/支出双列优先于金额列', () => {
    const csv = `交易日期,收入金额,支出金额,对方户名,余额
2026-11-05,300.00,,张三,1300.00
2026-11-06,,150.00,李四,1150.00`
    const r = parseBankStatementText(csv)
    expect(r.rows.map((x) => [x.direction, x.amount])).toEqual([
      ['in', '300.00'],
      ['out', '150.00'],
    ])
  })

  it('借贷标志列决定方向', () => {
    const csv = `交易日期,借贷标志,交易金额,摘要
2026-11-07,贷,100.00,收款
2026-11-08,借,80.00,付款`
    const r = parseBankStatementText(csv)
    expect(r.rows.map((x) => x.direction)).toEqual(['in', 'out'])
  })

  it('全正数且无任何方向信息时 fail-closed', () => {
    const csv = `交易日期,交易金额,摘要
2026-11-09,100.00,不明
2026-11-10,200.00,不明`
    const r = parseBankStatementText(csv)
    expect(r.rows).toHaveLength(0)
    expect(r.skipped.every((s) => /缺收付方向/.test(s.reason))).toBe(true)
  })

  it('表头认不出时抛错并点名缺什么', () => {
    expect(() => parseBankStatementText('foo,bar\n1,2')).toThrowError(/表头识别失败/)
  })

  it('未识别的列原样点名,不静默丢', () => {
    const csv = `交易日期,借贷标志,交易金额,神秘列\n2026-11-11,贷,50.00,x`
    const r = parseBankStatementText(csv)
    expect(r.unknownColumns).toContain('神秘列')
    expect(r.rows).toHaveLength(1)
  })

  it('制表符分隔与 GBK 乱码告警', () => {
    const tsv = '交易日期\t借贷标志\t交易金额\n2026-11-12\t贷\t60.00'
    const r = parseBankStatementText(tsv, { format: 'tsv' })
    expect(r.rows[0]).toMatchObject({ txnDate: '2026-11-12', direction: 'in', amount: '60.00' })
    const mojibake = parseBankStatementText('\uFEFF交易日期,借贷标志,交易金额\n2026-11-12,贷,60.00\uFFFD')
    expect(mojibake.warnings.join('')).toMatch(/U\+FFFD/)
  })
})
