// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, expect, it } from 'vitest'

import {
  buildOfficialApiPayload,
  buildOfficialApiQuery,
  findOfficialDataApiDef,
  listOfficialDataApiCatalog,
  OFFICIAL_DATA_APIS,
  type OfficialDataApiDef,
  type OfficialMedicalDataContext,
} from '../src/services/official-channel/official-data-apis.js'

const TEST_CTX: OfficialMedicalDataContext = {
  psnNo: 'TEST_PSN_001',
  name: '测试姓名',
  certNo: 'TEST_CERT_001',
  certType: '01',
  admDvsCode: 'TEST_ADMDVS',
  insuAdmdvs: 'TEST_ADMDVS',
  poolareaNo: 'TEST_POOL',
  psnInsuRltsId: 'TEST_RLTS',
  insutype: 'TEST_TYPE',
  empNo: 'TEST_EMP',
  ptcp: 'TEST_CERT_001',
  mob: 'TEST_MOBILE',
}

describe('官方网厅数据接口清单', () => {
  it('接口键唯一，且医保已录入可直接调用的只读接口', () => {
    const keys = OFFICIAL_DATA_APIS.map((item) => item.key)
    expect(new Set(keys).size).toBe(keys.length)
    const medical = OFFICIAL_DATA_APIS.filter((item) => item.channel === 'medical')
    expect(medical.length).toBeGreaterThanOrEqual(18)
    expect(medical.every((item) => item.readOnly)).toBe(true)
    expect(keys).toContain('medical.profile')
    expect(keys).toContain('medical.insurance')
    expect(keys).toContain('medical.contribution-detail')
    expect(keys).toContain('medical.account-detail')
    expect(keys).toContain('medical.settlement')
    expect(keys).toContain('medical.treatment-info')
    expect(keys).toContain('medical.treatment-account')
    expect(keys).toContain('medical.index-contribution')
    expect(keys).toContain('medical.filing-records')
    expect(keys).toContain('medical.opsp-registration')
  })

  it('人社与税局也已登记服务端直连只读接口，参数默认值可直接组装', () => {
    expect(OFFICIAL_DATA_APIS.filter((item) => item.channel === 'hrss').map((item) => item.key)).toEqual([
      'hrss.profile',
    ])
    const taxKeys = OFFICIAL_DATA_APIS.filter((item) => item.channel === 'tax').map((item) => item.key)
    expect(taxKeys).toEqual(expect.arrayContaining(['tax.tax-profiles', 'tax.filing-history']))
    expect(OFFICIAL_DATA_APIS.filter((item) => item.channel !== 'medical').every((item) => item.readOnly)).toBe(true)
    const filing = buildOfficialApiPayload(
      findOfficialDataApiDef('tax.filing-history')!,
      {},
      TEST_CTX,
    )
    expect(String(filing.fromYmd)).toMatch(/^\d{4}-\d{2}-\d{2}$/)
    expect(String(filing.toYmd)).toMatch(/^\d{4}-\d{2}-\d{2}$/)
  })

  it('个人编号、姓名、证件号、参保区划等身份参数自动补齐，不需要调用方手填', () => {
    const def = findOfficialDataApiDef('medical.contribution-detail')
    expect(def).not.toBeNull()
    const payload = buildOfficialApiPayload(def!, { pageSize: 20 }, TEST_CTX)
    expect(payload).toEqual({
      pageNo: 1,
      pageNum: '',
      pageSize: 20,
      insutype: 'TEST_TYPE',
      name: '测试姓名',
      certType: '01',
      certNo: 'TEST_CERT_001',
      admDvsCode: 'TEST_ADMDVS',
      psnNo: 'TEST_PSN_001',
    })
  })

  it('调用方显式传入的参数优先于自动值和默认值', () => {
    const def = findOfficialDataApiDef('medical.treatment-info')
    const payload = buildOfficialApiPayload(
      def!,
      { year: 2025, insutype: 'OTHER', valiFlag: 0 },
      TEST_CTX,
    )
    expect(payload.year).toBe(2025)
    expect(payload.valiFlag).toBe(0)
    expect(payload.psnNo).toBe('TEST_PSN_001')
    expect(payload.psnInsuRltsId).toBe('TEST_RLTS')
    expect(payload.insuAdmdvs).toBe('TEST_ADMDVS')
    expect(payload.poolareaNo).toBe('TEST_POOL')
    expect(payload.extraNotDeclared).toBeUndefined()
  })

  it('首页参保缴费与备案查询自动补齐个人编号、证件号、险种和单位编号', () => {
    const contribution = buildOfficialApiPayload(
      findOfficialDataApiDef('medical.index-contribution')!,
      {},
      TEST_CTX,
    )
    expect(contribution).toMatchObject({
      admDvsCode: 'TEST_ADMDVS',
      psnNo: 'TEST_PSN_001',
      empNo: 'TEST_EMP',
      insutype: 'TEST_TYPE',
      pageNo: 1,
      pageSize: 10,
    })
    const filing = buildOfficialApiPayload(
      findOfficialDataApiDef('medical.filing-records')!,
      {},
      TEST_CTX,
    )
    expect(filing).toMatchObject({
      certNo: 'TEST_CERT_001',
      psnNo: 'TEST_PSN_001',
      pageNum: 1,
      pageSize: 10,
    })
    const opsp = buildOfficialApiPayload(
      findOfficialDataApiDef('medical.opsp-registration')!,
      {},
      TEST_CTX,
    )
    expect(opsp).toMatchObject({
      psnNo: 'TEST_PSN_001',
      starTime: '',
      endTime: '',
      pageNum: 1,
      pageSize: 10,
    })
  })

  it('待遇分页、待遇参数、账户返还三类接口自动补齐身份与分页参数', () => {
    const treatmentPage = buildOfficialApiPayload(
      findOfficialDataApiDef('medical.treatment-page')!,
      {},
      TEST_CTX,
    )
    expect(treatmentPage).toMatchObject({
      psnNo: 'TEST_PSN_001',
      pageNum: 1,
      pageSize: 10,
    })
    expect(String(treatmentPage.year)).toMatch(/^\d{4}$/)
    const treatmentParams = buildOfficialApiPayload(
      findOfficialDataApiDef('medical.treatment-params')!,
      {},
      TEST_CTX,
    )
    expect(treatmentParams).toMatchObject({
      psnNo: 'TEST_PSN_001',
      insutype: 'TEST_TYPE',
      insuAdmdvs: 'TEST_ADMDVS',
    })
    expect(String(treatmentParams.begntime)).toMatch(/^\d{4}-\d{2}-\d{2}$/)
    const accountReturn = buildOfficialApiPayload(
      findOfficialDataApiDef('medical.account-return')!,
      { year: '2025' },
      TEST_CTX,
    )
    expect(accountReturn).toMatchObject({
      year: '2025',
      valiFlag: '1',
      pageNum: 1,
      pageSize: 10,
      psnNo: 'TEST_PSN_001',
    })
  })

  it('基础信息接口使用官方要求的 data 包装体', () => {
    const def = findOfficialDataApiDef('medical.profile')
    expect(buildOfficialApiPayload(def!, {}, TEST_CTX)).toEqual({ data: {} })
  })

  it('个人账户明细未传日期时自动按最近一年补齐,避免官方接口报缺少时间条件', () => {
    const def = findOfficialDataApiDef('medical.account-detail')
    const payload = buildOfficialApiPayload(def!, {}, TEST_CTX)
    expect(payload.beginDate).toMatch(/^\d{4}-\d{2}-\d{2}$/)
    expect(payload.endDate).toMatch(/^\d{4}-\d{2}-\d{2}$/)
    expect(String(payload.endDate) >= String(payload.beginDate)).toBe(true)
    const overridden = buildOfficialApiPayload(
      def!,
      { beginDate: '2025-01-01', endDate: '2025-06-30' },
      TEST_CTX,
    )
    expect(overridden.beginDate).toBe('2025-01-01')
    expect(overridden.endDate).toBe('2025-06-30')
  })

  it('缺少必填且无自动来源的参数时给出明确中文报错', () => {
    const custom: OfficialDataApiDef = {
      key: 'medical.custom',
      channel: 'medical',
      title: '自定义',
      description: '测试',
      method: 'POST',
      path: '/hsa-pss-pw/web/pw/custom',
      readOnly: true,
      params: [{ name: 'year', label: '年度', type: 'number', required: true }],
    }
    expect(() => buildOfficialApiPayload(custom, {}, TEST_CTX)).toThrow('缺少必填参数：年度')
    expect(() => buildOfficialApiPayload(custom, { year: 'abc' }, TEST_CTX)).toThrow(
      '参数「年度」必须是数字',
    )
  })

  it('GET 接口把解析后的参数转为查询参数', () => {
    const custom: OfficialDataApiDef = {
      key: 'hrss.custom',
      channel: 'hrss',
      title: '自定义查询',
      description: '测试',
      method: 'GET',
      path: '/api/test',
      readOnly: true,
      params: [
        { name: 'pageNo', label: '页码', type: 'number', defaultValue: 1 },
        { name: 'keyword', label: '关键词', type: 'string' },
      ],
    }
    expect(buildOfficialApiQuery(custom, { keyword: '社保' }, TEST_CTX)).toEqual({
      pageNo: '1',
      keyword: '社保',
    })
  })

  it('对外清单只暴露字段说明，不携带 staticPayload 或任何个人身份值', () => {
    const catalog = listOfficialDataApiCatalog()
    expect(catalog.length).toBe(OFFICIAL_DATA_APIS.length)
    const profile = catalog.find((item) => item.key === 'medical.profile')
    expect(profile?.params).toEqual([])
    expect(JSON.stringify(catalog)).not.toContain('TEST_PSN_001')
    expect(JSON.stringify(catalog)).not.toContain('staticPayload')
    for (const item of catalog) {
      for (const param of item.params) {
        expect(param).not.toHaveProperty('autoValue')
      }
    }
  })

  it('全部已登记接口在空参调用时都能自动补齐并生成合法请求体', () => {
    const bad: string[] = []
    for (const def of OFFICIAL_DATA_APIS) {
      try {
        const payload = buildOfficialApiPayload(def, {}, TEST_CTX)
        expect(payload && typeof payload === 'object').toBe(true)
      } catch (err) {
        bad.push(`${def.key}:${err instanceof Error ? err.message : String(err)}`)
      }
    }
    expect(bad).toEqual([])
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
