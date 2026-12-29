// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, expect, it } from 'vitest'

import {
  arrearsGuidance,
  mergeOfficialPaymentRecords,
  parseOfficialJobResult,
  parseOfficialPaymentRecords,
  parseOfficialPaymentTables,
  reconcileOfficialPaymentAmounts,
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

describe('官方缴费查询真实表格结构(人社与医保校准)', () => {
  const hrssHeaders = [
    '序号',
    '单位编号',
    '单位名称',
    '费款所属期',
    '对应费款所属期',
    '缴费基数',
    '缴费类型',
    '单位应缴金额',
    '个人应缴金额',
    '单位应缴金额利息',
    '个人应缴金额利息',
    '单位应缴金额滞纳金',
    '个人应缴金额滞纳金',
    '其他来源应缴金额',
    '合计',
  ]

  it('人社个人缴费信息查询:按对应费款所属期归集养老缴费,失业工伤不写入台账', () => {
    const tables = [
      {
        source: 'hrss',
        tableLabel: '企业职工基本养老保险',
        headers: hrssHeaders,
        filter: '是',
        rows: [
          [
            '1',
            '4000334924',
            '吉**',
            '202611',
            '202611',
            '4488.9',
            '正常应缴',
            '718.22',
            '359.11',
            '0',
            '0',
            '0',
            '0',
            '0',
            '1077.33',
          ],
          [
            '2',
            '4000334924',
            '吉**',
            '202610',
            '202610',
            '4488.9',
            '正常应缴',
            '718.22',
            '359.11',
            '0',
            '0',
            '0',
            '0',
            '0',
            '1077.33',
          ],
          [
            '3',
            '4000334924',
            '吉**',
            '202609',
            '202609',
            '4488.9',
            '正常应缴',
            '718.22',
            '359.11',
            '0',
            '0',
            '0',
            '0',
            '0',
            '1077.33',
          ],
          [
            '4',
            '4000334924',
            '吉**',
            '202609',
            '202608',
            '95.7',
            '缴费基数调整补缴',
            '15.31',
            '7.65',
            '0',
            '0',
            '0',
            '0',
            '0',
            '22.96',
          ],
          [
            '5',
            '4000334924',
            '吉**',
            '202608',
            '202608',
            '4393.2',
            '正常应缴',
            '702.91',
            '351.46',
            '0',
            '0',
            '0',
            '0',
            '0',
            '1054.37',
          ],
          [
            '6',
            '4000334924',
            '吉**',
            '202609',
            '202607',
            '95.7',
            '缴费基数调整补缴',
            '15.31',
            '7.65',
            '0',
            '0',
            '0',
            '0',
            '0',
            '22.96',
          ],
          [
            '7',
            '4000334924',
            '吉**',
            '202607',
            '202607',
            '4393.2',
            '正常应缴',
            '702.91',
            '351.46',
            '0',
            '0',
            '0',
            '0',
            '0',
            '1054.37',
          ],
        ],
      },
      {
        source: 'hrss',
        tableLabel: '失业保险',
        headers: hrssHeaders,
        filter: '是',
        rows: [
          [
            '1',
            '4000334924',
            '吉**',
            '202611',
            '202611',
            '4488.9',
            '正常应缴',
            '31.42',
            '13.47',
            '0',
            '0',
            '0',
            '0',
            '0',
            '44.89',
          ],
        ],
      },
      {
        source: 'hrss',
        tableLabel: '工伤保险',
        headers: hrssHeaders,
        filter: '是',
        rows: [
          [
            '1',
            '4000334924',
            '吉**',
            '202611',
            '202611',
            '4488.9',
            '正常应缴',
            '7.18',
            '0',
            '0',
            '0',
            '0',
            '0',
            '0',
            '7.18',
          ],
        ],
      },
    ]
    const result = parseOfficialPaymentTables(tables)
    expect(result.records).toHaveLength(5)
    const sep = result.records.find((item) => item.periodMonth === '2026-09')
    expect(sep?.status).toBe('paid')
    expect(sep?.pensionAmount).toBe(1077.33)
    expect(sep?.medicalAmount).toBeUndefined()
    expect(sep?.totalAmount).toBe(1077.33)
    expect(sep?.insurance).toBe('pension')
    expect(sep?.snippet).toContain('企业职工基本养老保险')
    expect(result.records.find((item) => item.periodMonth === '2026-08')?.pensionAmount).toBe(
      1077.33,
    )
    expect(result.records.find((item) => item.periodMonth === '2026-07')?.pensionAmount).toBe(
      1077.33,
    )
    const nov = result.records.find((item) => item.periodMonth === '2026-11')
    expect(nov?.pensionAmount).toBe(1077.33)
    expect(result.arrears).toHaveLength(0)
  })

  it('人社个人缴费信息查询:是否足额到账=否 的月份识别为欠费', () => {
    const result = parseOfficialPaymentTables([
      {
        source: 'hrss',
        tableLabel: '企业职工基本养老保险',
        headers: hrssHeaders,
        filter: '否',
        rows: [
          [
            '1',
            '4000334924',
            '吉**',
            '202612',
            '202612',
            '4488.9',
            '正常应缴',
            '718.22',
            '359.11',
            '0',
            '0',
            '0',
            '0',
            '0',
            '1077.33',
          ],
        ],
      },
    ])
    expect(result.records).toHaveLength(1)
    expect(result.records[0]?.periodMonth).toBe('2026-12')
    expect(result.records[0]?.status).toBe('arrears')
    expect(result.records[0]?.pensionAmount).toBe(1077.33)
    expect(result.arrears).toHaveLength(1)
    expect(result.arrears[0]?.label).toBe('养老保险')
    expect(result.arrears[0]?.guidance).toContain('吉林税务社保缴费')
  })

  it('医保参保缴费信息:按险种类型取基本医疗与大额补助,跳过长期照护', () => {
    const tables = [
      {
        source: 'medical',
        tableLabel: '参保缴费信息',
        headers: [
          '序号',
          '险种类型',
          '费款所属期',
          '缴费时间',
          '缴费基数',
          '缴费总额',
          '个人应缴',
          '单位应缴',
          '缴交单位名称',
        ],
        filter: null,
        rows: [
          [
            '1',
            '职工基本医疗保险',
            '202611',
            '2026-11-24',
            '4488.90',
            '435.43',
            '89.78',
            '345.65',
            '吉林省爱智汇人工智能科技有限公司',
          ],
          [
            '2',
            '长期照护保险',
            '202611',
            '2026-11-24',
            '4488.90',
            '0.00',
            '0.00',
            '0.00',
            '吉林省爱智汇人工智能科技有限公司',
          ],
          [
            '3',
            '长期照护保险',
            '202610',
            '2026-09-23',
            '4393.20',
            '0.00',
            '0.00',
            '0.00',
            '吉林省爱智汇人工智能科技有限公司',
          ],
          [
            '4',
            '职工基本医疗保险',
            '202610',
            '2026-09-23',
            '4393.20',
            '426.14',
            '87.86',
            '338.28',
            '吉林省爱智汇人工智能科技有限公司',
          ],
          [
            '5',
            '大额医疗费用补助',
            '202601',
            '2026-01-10',
            '100.00',
            '58.33',
            '58.33',
            '0.00',
            '吉林省爱智汇人工智能科技有限公司',
          ],
        ],
      },
    ]
    const result = parseOfficialPaymentTables(tables)
    expect(result.records).toHaveLength(3)
    const nov = result.records.find((item) => item.periodMonth === '2026-11')
    expect(nov?.medicalAmount).toBe(435.43)
    expect(nov?.pensionAmount).toBeUndefined()
    expect(nov?.insurance).toBe('medical')
    expect(nov?.status).toBe('paid')
    expect(nov?.paidAt).toBe('2026-11-24')
    expect(
      result.records.some(
        (item) => item.periodMonth === '2026-10' && item.medicalAmount === 426.14,
      ),
    ).toBe(true)
    expect(
      result.records.some((item) => item.periodMonth === '2026-01' && item.medicalAmount === 58.33),
    ).toBe(true)
    expect(
      result.records.some((item) => item.periodMonth === '2026-10' && item.totalAmount === 0),
    ).toBe(false)
  })

  it('人社与医保同月记录可拼成同一月份养老+医疗总额', () => {
    const hrss = parseOfficialPaymentTables([
      {
        source: 'hrss',
        tableLabel: '企业职工基本养老保险',
        headers: hrssHeaders,
        filter: '是',
        rows: [
          [
            '1',
            '4000334924',
            '吉**',
            '202611',
            '202611',
            '4488.9',
            '正常应缴',
            '718.22',
            '359.11',
            '0',
            '0',
            '0',
            '0',
            '0',
            '1077.33',
          ],
        ],
      },
    ]).records
    const medical = parseOfficialPaymentTables([
      {
        source: 'medical',
        tableLabel: '参保缴费信息',
        headers: [
          '序号',
          '险种类型',
          '费款所属期',
          '缴费时间',
          '缴费基数',
          '缴费总额',
          '个人应缴',
          '单位应缴',
          '缴交单位名称',
        ],
        filter: null,
        rows: [
          [
            '1',
            '职工基本医疗保险',
            '202611',
            '2026-11-24',
            '4488.90',
            '435.43',
            '89.78',
            '345.65',
            '吉林省爱智汇人工智能科技有限公司',
          ],
        ],
      },
    ]).records
    const merged = mergeOfficialPaymentRecords([...hrss, ...medical])
    expect(merged).toHaveLength(1)
    expect(merged[0]?.periodMonth).toBe('2026-11')
    expect(merged[0]?.pensionAmount).toBe(1077.33)
    expect(merged[0]?.medicalAmount).toBe(435.43)
    expect(merged[0]?.totalAmount).toBe(1512.76)
    expect(merged[0]?.insurance).toBe('both')
  })

  it('人社与医保分两次同步时，后同步的险种保留已有另一险种并重算月度合计', () => {
    const pensionRecord = {
      periodMonth: '2026-11',
      pensionAmount: 1077.33,
      totalAmount: 1077.33,
      status: 'paid' as const,
      insurance: 'pension' as const,
      snippet: '企业职工基本养老保险 2026-11 正常应缴 合计1077.33元',
    }
    const medicalRecord = {
      periodMonth: '2026-11',
      medicalAmount: 435.43,
      totalAmount: 435.43,
      status: 'paid' as const,
      insurance: 'medical' as const,
      snippet: '参保缴费信息 2026-11 职工基本医疗保险 合计435.43元',
    }
    const afterPension = reconcileOfficialPaymentAmounts(pensionRecord, null)
    expect(afterPension).toEqual({
      pensionAmount: 1077.33,
      medicalAmount: 0,
      totalAmount: 1077.33,
    })
    const afterMedical = reconcileOfficialPaymentAmounts(medicalRecord, {
      pensionAmount: '1077.33',
      medicalAmount: '0.00',
    })
    expect(afterMedical).toEqual({
      pensionAmount: 1077.33,
      medicalAmount: 435.43,
      totalAmount: 1512.76,
    })
    const afterPensionAgain = reconcileOfficialPaymentAmounts(pensionRecord, {
      pensionAmount: '1077.33',
      medicalAmount: '435.43',
    })
    expect(afterPensionAgain).toEqual(afterMedical)
  })

  it('只有总额而没有分险种金额的旧页面记录也保留另一险种，不把养老或医疗清零', () => {
    const medicalTotalOnly = reconcileOfficialPaymentAmounts(
      {
        totalAmount: 345.65,
        status: 'paid',
        insurance: 'medical',
        snippet: '医疗保险 合计345.65元',
      } as never,
      { pensionAmount: '861.42', medicalAmount: '0.00' },
    )
    expect(medicalTotalOnly).toEqual({
      pensionAmount: 861.42,
      medicalAmount: 345.65,
      totalAmount: 1207.07,
    })
    const pensionTotalOnly = reconcileOfficialPaymentAmounts(
      {
        totalAmount: 861.42,
        status: 'paid',
        insurance: 'pension',
        snippet: '养老保险 合计861.42元',
      } as never,
      { pensionAmount: '0.00', medicalAmount: '345.65' },
    )
    expect(pensionTotalOnly).toEqual({
      pensionAmount: 861.42,
      medicalAmount: 345.65,
      totalAmount: 1207.07,
    })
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
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
