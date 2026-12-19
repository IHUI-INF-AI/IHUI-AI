// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​‌​​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​​‌‌​​‌​‍‍​‌​‌‌​‌‍‍​​‌‌​‌​‌‍‍​​‌​​‌​​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, expect, it } from 'vitest'

import {
  arrearsGuidance,
  parseOfficialJobResult,
  parseOfficialPaymentRecords,
} from '../src/services/official-channel/official-portal-ledger.js'

describe('官方个人网厅缴费与欠费解析', () => {
  it('识别养老、医疗分行缴费记录并合并为同月已缴', () => {
    const text = [
      '缴费记录',
      '费款所属期 险种 缴费基数 实缴金额 缴费状态 缴费日期 税票号码',
      '2026-01 养老保险 4307.10 861.42 已缴 2026-01-15 T202601150001',
      '2026-01 医疗保险 4307.10 344.56 已缴 2026-01-15 T202601150002',
      '2026-02 养老保险 4307.10 861.42 已缴 2026-02-14 T202602140001',
    ].join('\n')
    const result = parseOfficialPaymentRecords(text)
    expect(result.records).toHaveLength(2)
    const jan = result.records.find((item) => item.periodMonth === '2026-01')
    expect(jan?.status).toBe('paid')
    expect(jan?.pensionAmount).toBe(861.42)
    expect(jan?.medicalAmount).toBe(344.56)
    expect(jan?.totalAmount).toBe(1205.98)
    expect(jan?.paidAt).toBe('2026-01-15')
    expect(result.arrears).toHaveLength(0)
  })

  it('识别整行欠费记录并给出清欠路径', () => {
    const text = [
      '个人参保缴费查询',
      '所属期：2026年03月 医疗保险 缴费基数 4307.10 欠费金额 344.56元 缴费状态：欠费',
    ].join('\n')
    const result = parseOfficialPaymentRecords(text)
    expect(result.records).toHaveLength(1)
    const record = result.records[0]
    expect(record?.periodMonth).toBe('2026-03')
    expect(record?.status).toBe('arrears')
    expect(record?.medicalAmount).toBe(344.56)
    expect(result.arrears).toHaveLength(1)
    expect(result.arrears[0]?.label).toBe('医疗保险')
    expect(result.arrears[0]?.guidance).toContain('吉林税务社保缴费')
    expect(arrearsGuidance('pension')).toContain('养老保险')
  })

  it('表头和菜单不算缴费记录，缺省状态不猜成欠费', () => {
    const text = [
      '我要办 缴费记录 欠费查询 参保缴费证明',
      '费款所属期 缴费基数 应缴金额 实缴金额 缴费状态',
      '2026-04 4307.10 1205.98 1205.98',
    ].join('\n')
    const result = parseOfficialPaymentRecords(text)
    expect(result.records).toHaveLength(0)
    expect(result.arrears).toHaveLength(0)
  })

  it('不把无欠费说明误判为欠费', () => {
    const text = [
      '缴费记录',
      '2026-05 养老保险 4307.10 861.42 已缴 2026-05-10 T202605100001 无欠费',
    ].join('\n')
    const result = parseOfficialPaymentRecords(text)
    expect(result.records[0]?.status).toBe('paid')
    expect(result.arrears).toHaveLength(0)
  })
})

describe('官方办件结果回查解析', () => {
  const query = {
    jobLabel: '灵活就业养老保险停保',
    officialRef: 'SB202612200001',
    subjectName: '李春川',
    periodMonth: '2026-12',
  }

  it('识别审核通过并提取官方编号', () => {
    const text = [
      '我的办件',
      '受理编号：SB202612200001 参保人：李春川 业务名称：个体人员停保登记',
      '办理状态：审核通过 审核结果：已办结',
    ].join('\n')
    const info = parseOfficialJobResult(text, query)
    expect(info.state).toBe('approved')
    expect(info.officialRef).toBe('SB202612200001')
    expect(info.summary).toContain('审核通过')
  })

  it('识别官方退回并给出原因', () => {
    const text = [
      '办件查询',
      '受理编号：SB202612200001 参保人：李春川 业务名称：个体人员停保登记',
      '办理状态：退回',
      '退回原因：存在医保欠费，请先清缴后再申请停保',
    ].join('\n')
    const info = parseOfficialJobResult(text, query)
    expect(info.state).toBe('rejected')
    expect(info.reason).toContain('医保欠费')
  })

  it('识别审核中', () => {
    const text = '受理编号：SB202612200001 参保人：李春川\n办理状态：待审核\n提交时间：2026-12-20'
    const info = parseOfficialJobResult(text, query)
    expect(info.state).toBe('pending')
  })

  it('页面里没有本人或编号时返回未知，不拿菜单字当结果', () => {
    const text = '我的办件 办件查询 办理进度 审核结果 已受理 审核中'
    expect(parseOfficialJobResult(text, query).state).toBe('unknown')
  })
})