// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, expect, it } from 'vitest'

import {
  cookieHeaderFor,
  filingCycleFromNsqx,
  isEtaxSessionInvalid,
  mapTaxTypeByName,
  normalizeEtaxDate,
  normalizeEtaxFilingHistory,
  normalizeEtaxTaxProfiles,
  parseEtaxRate,
  periodFromRange,
} from '../src/services/fin-accounting/etax-pull.js'

describe('cookieHeaderFor:按域名与 path 过滤', () => {
  const cookies = [
    { name: 'etax_sid', value: 'a', domain: 'etax.jilin.chinatax.gov.cn', path: '/' },
    { name: 'root_sid', value: 'b', domain: 'chinatax.gov.cn', path: '/' },
    { name: 'tpass_sid', value: 'c', domain: 'tpass.jilin.chinatax.gov.cn', path: '/' },
    { name: 'sbzx_only', value: 'd', domain: 'etax.jilin.chinatax.gov.cn', path: '/sbzx/' },
    { name: 'evil', value: 'e', domain: 'notchinatax.gov.cn', path: '/' },
  ]

  it('只带当前域及其父域、且 path 匹配的 Cookie', () => {
    const header = cookieHeaderFor(cookies, 'etax.jilin.chinatax.gov.cn', '/sbzx/api/x')
    expect(header).toBe('etax_sid=a; root_sid=b; sbzx_only=d')
  })

  it('/xxbg 路径不带 /sbzx/ 限定的 Cookie,也不带 tpass/伪造域', () => {
    const header = cookieHeaderFor(cookies, 'etax.jilin.chinatax.gov.cn', '/xxbg/api/x')
    expect(header).toBe('etax_sid=a; root_sid=b')
  })
})

describe('isEtaxSessionInvalid:会话失效识别', () => {
  it('业务码 9999 / 会话失效文案都算失效', () => {
    expect(isEtaxSessionInvalid({ msg: '会话失效，请重新登录！', code: '9999' })).toBe(true)
    expect(isEtaxSessionInvalid({ code: 9999 })).toBe(true)
    expect(isEtaxSessionInvalid({ msg: '登录超时，请重新登录' })).toBe(true)
  })

  it('正常回包、HTML 文本、空值都不算会话失效', () => {
    expect(isEtaxSessionInvalid({ code: '1000', Data: {} })).toBe(false)
    expect(isEtaxSessionInvalid('<html>412</html>')).toBe(false)
    expect(isEtaxSessionInvalid(null)).toBe(false)
  })
})

describe('税种类型 / 周期 / 税率 / 日期解析', () => {
  it('按名称归税种', () => {
    expect(mapTaxTypeByName('增值税')).toBe('VAT')
    expect(mapTaxTypeByName('城市维护建设税')).toBe('SURTAX')
    expect(mapTaxTypeByName('教育费附加')).toBe('SURTAX')
    expect(mapTaxTypeByName('企业所得税')).toBe('CIT')
    expect(mapTaxTypeByName('个人所得税')).toBe('IIT')
    expect(mapTaxTypeByName('印花税')).toBe('STAMP')
    expect(mapTaxTypeByName('残疾人就业保障金')).toBe('OTHER')
    expect(mapTaxTypeByName('非税收入通用申报表')).toBe('OTHER')
  })

  it('纳税期限名称 → filingCycle', () => {
    expect(filingCycleFromNsqx('按月')).toBe('monthly')
    expect(filingCycleFromNsqx('按季')).toBe('quarterly')
    expect(filingCycleFromNsqx('按年')).toBe('annual')
    expect(filingCycleFromNsqx('')).toBe('monthly')
  })

  it('税率:小数与百分数都归一成 0~1', () => {
    expect(parseEtaxRate('0.13')).toBe(0.13)
    expect(parseEtaxRate('13%')).toBe(0.13)
    expect(parseEtaxRate('3')).toBe(0.03)
    expect(parseEtaxRate('')).toBeNull()
    expect(parseEtaxRate('abc')).toBeNull()
  })

  it('日期:多种写法归一成 YYYY-MM-DD', () => {
    expect(normalizeEtaxDate('20240101')).toBe('2024-01-01')
    expect(normalizeEtaxDate('2024-01-01 00:00:00')).toBe('2024-01-01')
    expect(normalizeEtaxDate('')).toBeNull()
  })
})

describe('periodFromRange:所属期口径', () => {
  it('季度', () => {
    expect(periodFromRange('2026-07-01', '2026-09-30').period).toBe('2026-Q3')
  })
  it('年度', () => {
    expect(periodFromRange('2025-01-01', '2025-12-31').period).toBe('2025')
  })
  it('月度', () => {
    expect(periodFromRange('2026-02-01', '2026-02-28').period).toBe('2026-02')
  })
  it('不规则区间保留起止日', () => {
    expect(periodFromRange('2026-01-15', '2026-03-20').period).toBe('2026-01-15~2026-03-20')
  })
})

describe('normalizeEtaxTaxProfiles:核定明细归一', () => {
  const items = [
    { Zsxmmc: '增值税', Zspmmc: '货物', Nsqxmc: '按月', Sbqxmc: '次月15日内', Rdyxqq: '20240101', Rdyxqz: '20991231', Zsl: '0.01' },
    { Zsxmmc: '增值税', Zspmmc: '服务', Nsqxmc: '按月', Rdyxqq: '2024-01-01', Rdyxqz: '2099-12-31', Zsl: '0.01' },
    { Zsxmmc: '城市维护建设税', Nsqxmc: '按季', Rdyxqq: '2024-01-01', Rdyxqz: '2099-12-31', Zsl: '0.07' },
    { Zsxmmc: '企业所得税', Nsqxmc: '按季', Rdyxqq: '2024-01-01', Rdyxqz: '2099-12-31' },
    { Zsxmmc: '印花税', Nsqxmc: '按季', Rdyxqq: '2020-01-01', Rdyxqz: '2020-12-31' },
    { Zsxmmc: '残疾人就业保障金', Nsqxmc: '按年', Rdyxqq: '2025-01-01', Rdyxqz: '2099-12-31' },
  ]

  it('同税种多品目合并成一条 active 核定,过期的丢弃', () => {
    const out = normalizeEtaxTaxProfiles(items, '2026-12-17')
    const byType = Object.fromEntries(out.map((p) => [p.taxType, p]))
    expect(Object.keys(byType).sort()).toEqual(['CIT', 'OTHER', 'SURTAX', 'VAT'])
    expect(byType.VAT?.filingCycle).toBe('monthly')
    expect(byType.VAT?.itemNames).toEqual(['货物', '服务'])
    expect(byType.VAT?.rate).toBe(0.01)
    expect(byType.VAT?.effectiveFrom).toBe('2024-01-01')
    expect(byType.VAT?.remark).toContain('税局核定自动同步')
    expect(byType.CIT?.filingCycle).toBe('quarterly')
    expect(byType.OTHER?.filingCycle).toBe('annual')
    expect(byType.STAMP).toBeUndefined()
  })

  it('尚无生效日期的核定按当前有效处理', () => {
    const out = normalizeEtaxTaxProfiles([{ Zsxmmc: '增值税', Nsqxmc: '按月' }], '2026-12-17')
    expect(out).toHaveLength(1)
    expect(out[0]?.effectiveFrom).toBeNull()
    expect(out[0]?.effectiveTo).toBeNull()
  })
})

describe('normalizeEtaxFilingHistory:申报历史归一', () => {
  const raw = [
    {
      sbuuid: 'A1',
      pzxh: '1',
      zsxmDm: '10104',
      yzpzzlDm: 'BDA0611159',
      skssqq: '2026-07-01',
      skssqz: '2026-09-30',
      sbrq: '2026-10-17',
      sbbMc: '《A200000中华人民共和国企业所得税月（季）度预缴纳税申报表（A类，2021年版）》',
    },
    {
      sbuuid: 'A2',
      pzxh: '2',
      zsxmDm: '30218',
      yzpzzlDm: 'BDA0610857',
      skssqq: '2024-01-01',
      skssqz: '2024-12-31',
      sbrq: '2024-12-02',
      sbbMc: '《残疾人就业保障金缴费申报表》',
    },
    {
      sbuuid: 'A3',
      pzxh: '3',
      zsxmDm: '30203',
      yzpzzlDm: 'BDA0610611',
      skssqq: '2026-04-01',
      skssqz: '2026-06-30',
      sbrq: '2026-07-08',
      sbbMc: '《增值税及附加税费申报表（小规模纳税人适用）》',
    },
    // 重复 sbuuid 只留一条
    { sbuuid: 'A1', skssqq: '2026-07-01', skssqz: '2026-09-30', sbbMc: '企业所得税' },
    // 缺所属期直接丢弃
    { sbuuid: 'A4', sbbMc: '增值税及附加税费申报表（小规模纳税人适用）' },
  ]

  it('压平字段并去重', () => {
    const out = normalizeEtaxFilingHistory(raw)
    expect(out).toHaveLength(3)
    expect(out[0]).toMatchObject({
      externalId: 'A1',
      taxType: 'CIT',
      period: '2026-Q3',
      declaredAt: '2026-10-17',
      formCode: 'BDA0611159',
    })
    expect(out[1]).toMatchObject({ externalId: 'A2', taxType: 'OTHER', period: '2024', declaredAt: '2024-12-02' })
    expect(out[2]).toMatchObject({ externalId: 'A3', taxType: 'VAT', period: '2026-Q2' })
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
