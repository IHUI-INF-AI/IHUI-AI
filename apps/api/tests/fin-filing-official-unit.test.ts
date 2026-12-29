// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, expect, it } from 'vitest'

import {
  TAX_PAGE_SCAN_EXPRESSION,
  buildFilingOfficialVars,
  buildOfficialScanGuidance,
  detectOfficialScanBlockingReason,
  evaluateFilingOfficialPreflight,
  evaluateFilingOfficialReadiness,
  filingScriptKey,
  findForbiddenFilingStep,
  isReturnAutoCheckOkForCurrentTask,
  isUncertainOfficialRun,
  normalizeTaxPageScan,
  planOfficialBatch,
  resolveOfficialReceipt,
  runFilingOfficialBatch,
  type FilingOfficialVarsRow,
  type OfficialBatchRow,
  type TaxPageScan,
} from '../src/services/fin-accounting/filing-official-service.js'
import type { OfficialStep } from '../src/services/official-channel/step-runner.js'

const COMMIT_STEPS: OfficialStep[] = [
  { type: 'clickText', text: '我要申报' },
  { type: 'waitForAnyText', texts: ['申报表'] },
  { type: 'clickText', text: '提交申报', commit: true },
]

const ROW: FilingOfficialVarsRow = {
  id: '00000000-0000-4000-8000-000000000001',
  taskId: '00000000-0000-4000-8000-000000000002',
  clientId: '00000000-0000-4000-8000-000000000003',
  period: '2026-11',
  taxType: 'VAT',
  formCode: 'vat_main',
  formName: '增值税及附加税费申报表(一般纳税人适用)',
  taxableBase: '100000.00',
  taxAmount: '13000.00',
  payload: {
    lines: [
      { code: 'sales_output', name: '销项税额', amount: '13000.00' },
      { code: '', name: '无编码行', amount: '1.00' },
      { code: 'sales-input', name: '进项税额', amount: null },
    ],
    totals: { tax_due: '13000.00', remark: null },
  },
}

describe('申报表官方自动填报脚本键与变量', () => {
  it('按税种生成现有官方脚本表的 tx_ 键且不超过 20 字符', () => {
    expect(filingScriptKey('VAT')).toBe('tx_VAT')
    expect(filingScriptKey('VEHICLE_VESSEL')).toBe('tx_VEHICLE_VESSEL')
    expect(filingScriptKey('culture/fee')).toBe('tx_CULTURE_FEE')
    expect(filingScriptKey('a-very-long-tax-type-name').length).toBeLessThanOrEqual(20)
    expect(filingScriptKey('')).toBe('tx_OTHER')
  })

  it('把申报表表头、明细行与合计映射为步骤占位变量', () => {
    const vars = buildFilingOfficialVars(ROW)
    expect(vars['returnId']).toBe(ROW.id)
    expect(vars['period']).toBe('2026-11')
    expect(vars['year']).toBe('2026')
    expect(vars['month']).toBe('11')
    expect(vars['taxableBase']).toBe('100000.00')
    expect(vars['taxAmount']).toBe('13000.00')
    expect(vars['line_sales_output']).toBe('13000.00')
    expect(vars['line_sales_output_name']).toBe('销项税额')
    expect(vars['line_sales_input']).toBe('')
    expect(vars['total_tax_due']).toBe('13000.00')
    expect(vars['total_remark']).toBe('')
  })
})

describe('申报表自动报送硬闸门', () => {
  const ready = {
    status: 'approved',
    autoCheckOk: true,
    reconcileOk: true,
    calibrated: true,
    steps: COMMIT_STEPS,
  }

  it('复核通过、预填一致、脚本已校准且含提交动作时放行', () => {
    expect(evaluateFilingOfficialReadiness(ready)).toEqual({ ok: true })
  })

  it('已报送、未复核通过、复核失败分别拒绝', () => {
    expect(evaluateFilingOfficialReadiness({ ...ready, status: 'filed' })).toMatchObject({
      ok: false,
      code: 'FILING_RETURN_ALREADY_FILED',
    })
    expect(evaluateFilingOfficialReadiness({ ...ready, status: 'submitted' })).toMatchObject({
      ok: false,
      code: 'FILING_OFFICIAL_NOT_APPROVED',
    })
    expect(evaluateFilingOfficialReadiness({ ...ready, autoCheckOk: false })).toMatchObject({
      ok: false,
      code: 'FILING_OFFICIAL_AUTOCHECK_FAILED',
    })
  })

  it('未做预填比对或比对不一致时拒绝', () => {
    for (const reconcileOk of [undefined, null, false]) {
      expect(evaluateFilingOfficialReadiness({ ...ready, reconcileOk })).toMatchObject({
        ok: false,
        code: 'FILING_OFFICIAL_RECONCILE_REQUIRED',
      })
    }
  })

  it('上次已进入提交阶段但结果不确定时拒绝再次提交', () => {
    expect(evaluateFilingOfficialReadiness({ ...ready, uncertainPriorRun: true })).toMatchObject({
      ok: false,
      code: 'FILING_OFFICIAL_PRIOR_RUN_UNCERTAIN',
    })
  })

  it('脚本未校准、脚本为空、缺少提交动作分别拒绝', () => {
    expect(evaluateFilingOfficialReadiness({ ...ready, calibrated: false })).toMatchObject({
      ok: false,
      code: 'FILING_OFFICIAL_SCRIPT_NOT_CALIBRATED',
    })
    expect(evaluateFilingOfficialReadiness({ ...ready, steps: [] })).toMatchObject({
      ok: false,
      code: 'FILING_OFFICIAL_SCRIPT_INVALID',
    })
    expect(
      evaluateFilingOfficialReadiness({
        ...ready,
        steps: [{ type: 'clickText', text: '我要查询' }],
      }),
    ).toMatchObject({ ok: false, code: 'FILING_OFFICIAL_COMMIT_STEP_MISSING' })
  })

  it('预检允许未校准脚本但拒绝已报送表和空脚本', () => {
    expect(evaluateFilingOfficialPreflight({ status: 'draft', steps: COMMIT_STEPS })).toEqual({
      ok: true,
    })
    expect(evaluateFilingOfficialPreflight({ status: 'filed', steps: COMMIT_STEPS })).toMatchObject(
      {
        ok: false,
        code: 'FILING_RETURN_ALREADY_FILED',
      },
    )
    expect(evaluateFilingOfficialPreflight({ status: 'approved', steps: [] })).toMatchObject({
      ok: false,
      code: 'FILING_OFFICIAL_SCRIPT_INVALID',
    })
    expect(
      evaluateFilingOfficialPreflight({
        status: 'approved',
        steps: [{ type: 'clickText', text: '我要查询' }],
      }),
    ).toMatchObject({ ok: false, code: 'FILING_OFFICIAL_COMMIT_STEP_MISSING' })
  })

  it('脚本包含缴款、扣款或作废申报按钮时拒绝(只允许提交申报)', () => {
    const unsafeSteps: OfficialStep[] = [
      ...COMMIT_STEPS,
      { type: 'clickText', text: '立即缴款', commit: true },
    ]
    expect(evaluateFilingOfficialReadiness({ ...ready, steps: unsafeSteps })).toMatchObject({
      ok: false,
      code: 'FILING_OFFICIAL_SCRIPT_INVALID',
    })
    expect(
      evaluateFilingOfficialPreflight({ status: 'approved', steps: unsafeSteps }),
    ).toMatchObject({
      ok: false,
      code: 'FILING_OFFICIAL_SCRIPT_INVALID',
    })
    expect(findForbiddenFilingStep(unsafeSteps)).toContain('缴款')
  })
})

describe('官方回执与不确定状态识别', () => {
  it('优先读取 officialRef 或 receiptNo 提取字段', () => {
    expect(resolveOfficialReceipt({ officialRef: '1101202611240001' })).toEqual({
      officialRef: '1101202611240001',
      summary: null,
    })
    expect(resolveOfficialReceipt({ receiptNo: 'R-2026-001', summary: '申报成功' })).toEqual({
      officialRef: 'R-2026-001',
      summary: '申报成功',
    })
  })

  it('无编号但页面明确出现成功提示时按已受理返回', () => {
    expect(resolveOfficialReceipt({ summary: '增值税及附加税费申报成功' })).toEqual({
      officialRef: null,
      summary: '增值税及附加税费申报成功',
    })
  })

  it('既无编号也无成功提示时按不确定处理', () => {
    expect(resolveOfficialReceipt({})).toBeNull()
    expect(resolveOfficialReceipt({ summary: '正在处理中' })).toBeNull()
  })

  it('只把失败且已进入提交阶段的记录判为禁止重试的不确定状态', () => {
    expect(isUncertainOfficialRun({ officialRun: { ok: false, committed: true } })).toBe(true)
    expect(isUncertainOfficialRun({ officialRun: { ok: false, committed: false } })).toBe(false)
    expect(isUncertainOfficialRun({ officialRun: { ok: true, committed: true } })).toBe(false)
    expect(isUncertainOfficialRun({})).toBe(false)
    expect(isUncertainOfficialRun(null)).toBe(false)
  })
})

describe('电子税务局页面扫描与 AI 校准提示', () => {
  it('页面扫描表达式语法合法', () => {
    expect(() => new Function(`return ${TAX_PAGE_SCAN_EXPRESSION}`)).not.toThrow()
  })

  it('采集可见按钮时传入真实元素生成定位器,不引用未定义变量', () => {
    const button = {
      tagName: 'BUTTON',
      id: 'btn-submit',
      innerText: '提交申报',
      disabled: false,
      getAttribute: () => null,
      getBoundingClientRect: () => ({ width: 80, height: 32 }),
    }
    const doc = {
      body: { innerText: '增值税申报' },
      title: '增值税申报',
      location: { href: 'https://etax.chinatax.gov.cn/declare' },
      defaultView: {
        getComputedStyle: () => ({ display: 'block', visibility: 'visible', opacity: '1' }),
      },
      querySelectorAll: (selector: string) => {
        if (selector === '#btn-submit' || selector.startsWith('button,')) return [button]
        return []
      },
      getElementsByTagName: () => [],
    }
    Object.assign(button, { ownerDocument: doc })
    const scan = new Function('document', `return ${TAX_PAGE_SCAN_EXPRESSION}`)(doc)
    expect(scan.buttons).toEqual([
      { text: '提交申报', tag: 'button', disabled: false, selector: '#btn-submit' },
    ])
  })

  it('规整扫描结果:裁剪、去重、过滤密码框与不完整数据', () => {
    const scan = normalizeTaxPageScan({
      url: ' https://etax.chinatax.gov.cn/declare ',
      title: '  增值税申报  ',
      buttons: [
        { text: '我要申报', tag: 'button' },
        { text: '我要申报', tag: 'a' },
        { text: '   ', tag: 'button' },
        null,
      ],
      inputs: [
        { label: '销售额', type: 'TEXT', placeholder: '请输入', hasValue: true },
        { label: '销售额', type: 'text' },
        { label: '密码', type: 'password' },
        { label: '', type: 'text' },
      ],
      selects: [
        {
          label: '申报类型',
          options: [{ text: '正常申报', selected: true }, { text: '作废申报' }],
        },
        { label: '申报类型', options: [] },
      ],
      frames: [{ src: 'https://etax.chinatax.gov.cn/frame', title: '嵌套页', blocked: true }],
    })
    expect(scan.url).toBe('https://etax.chinatax.gov.cn/declare')
    expect(scan.title).toBe('增值税申报')
    expect(scan.buttons).toEqual([{ text: '我要申报', tag: 'button', disabled: false }])
    expect(scan.inputs).toEqual([
      {
        label: '销售额',
        type: 'text',
        placeholder: '请输入',
        hasValue: true,
        disabled: false,
        readonly: false,
      },
    ])
    expect(scan.selects).toHaveLength(1)
    expect(scan.selects[0]?.options[0]).toEqual({
      text: '正常申报',
      selected: true,
      disabled: false,
    })
    expect(scan.frames[0]).toEqual({
      src: 'https://etax.chinatax.gov.cn/frame',
      title: '嵌套页',
      blocked: true,
    })
    expect(normalizeTaxPageScan(null)).toMatchObject({
      url: '',
      title: '',
      text: '',
      buttons: [],
      inputs: [],
      selects: [],
      frames: [],
    })
  })

  it('生成按钮/输入/下拉定位提示并提醒缴款作废与跨域 iframe 风险', () => {
    const scan: TaxPageScan = {
      url: 'https://etax.chinatax.gov.cn/declare',
      title: '增值税及附加税费申报',
      text: '申报表',
      buttons: [
        { text: '我要申报', tag: 'button', disabled: false },
        { text: '提交申报', tag: 'button', disabled: false },
        { text: '立即缴款', tag: 'button', disabled: false },
      ],
      inputs: [
        {
          label: '销售额',
          type: 'text',
          placeholder: '',
          hasValue: false,
          disabled: false,
          readonly: false,
        },
      ],
      selects: [
        {
          label: '申报类型',
          disabled: false,
          options: [{ text: '正常申报', selected: true, disabled: false }],
        },
      ],
      frames: [{ src: 'https://other.example/embed', title: '外部框架', blocked: true }],
    }
    const guidance = buildOfficialScanGuidance(scan)
    expect(guidance.summary).toContain('按钮 3 个')
    expect(guidance.stepHints.join('\n')).toContain('clickText')
    expect(guidance.stepHints.join('\n')).toContain('销售额')
    expect(guidance.stepHints.join('\n')).toContain('申报类型')
    expect(guidance.warnings.join('\n')).toContain('跨域 iframe')
    expect(guidance.warnings.join('\n')).toContain('立即缴款')
    expect(guidance.warnings.join('\n')).toContain('禁止点击')
  })

  it('页面没有任何可操作元素时明确提醒等待加载或进入具体申报表', () => {
    const guidance = buildOfficialScanGuidance(normalizeTaxPageScan({ title: '加载中' }))
    expect(guidance.warnings.join('\n')).toContain('未识别到可操作元素')
  })

  it('识别税局明确拦截并给出结构化阻断原因,避免继续盲点或重复申报', () => {
    const declared = normalizeTaxPageScan({
      title: '增值税及附加税费申报（小规模纳税人）',
      text: '检测不通过 当前业务存在以下情况，无法继续办理。 您本属期已申报增值税，如需调整，请通过【申报更正与作废】进行处理。',
      buttons: [{ text: '返回首页', tag: 'button' }],
    })
    expect(detectOfficialScanBlockingReason(declared)).toContain('本属期已申报')
    const guidance = buildOfficialScanGuidance(declared)
    expect(guidance.blockingReason).toContain('禁止重复提交申报')
    expect(guidance.warnings[0]).toContain('本属期已申报')
    expect(buildOfficialScanGuidance(normalizeTaxPageScan({ text: '请选择申报表' })).blockingReason).toBeUndefined()
  })

  it('扫描页面时采集稳定定位器并给 click/type 精确定位提示', () => {
    expect(TAX_PAGE_SCAN_EXPRESSION).toContain('selectorOf')
    const scan = normalizeTaxPageScan({
      buttons: [{ text: '我要申报', tag: 'button', selector: '  #submitDeclare  ' }],
      inputs: [
        {
          label: '销售额',
          type: 'text',
          selector: 'input[name="salesAmount"]',
          hasValue: false,
        },
        { label: '无定位器输入项', type: 'text', selector: '   ' },
      ],
      selects: [{ label: '申报类型', selector: '#declareType', options: [] }],
    })
    expect(scan.buttons[0]?.selector).toBe('#submitDeclare')
    expect(scan.inputs[0]?.selector).toBe('input[name="salesAmount"]')
    expect(scan.inputs[1]?.selector).toBeUndefined()
    expect(scan.selects[0]?.selector).toBe('#declareType')
    const guidance = buildOfficialScanGuidance(scan)
    expect(guidance.stepHints.join('\n')).toContain('click（页面元素定位）')
    expect(guidance.stepHints.join('\n')).toContain('#submitDeclare')
    expect(guidance.stepHints.join('\n')).toContain('type（页面元素定位 + 填写内容）')
    expect(guidance.stepHints.join('\n')).toContain('input[name="salesAmount"]')
  })
})

describe('多张申报表批量自动报送选单', () => {
  const base: Omit<OfficialBatchRow, 'id' | 'formName' | 'taxType' | 'status'> = {
    autoCheckOk: true,
    reconcileOk: true,
    uncertainPriorRun: false,
  }
  const rows: OfficialBatchRow[] = [
    { ...base, id: 'r1', formName: '增值税主表', taxType: 'VAT', status: 'approved' },
    { ...base, id: 'r2', formName: '增值税附表', taxType: 'VAT', status: 'filed' },
    {
      ...base,
      id: 'r3',
      formName: '企业所得税主表',
      taxType: 'CIT',
      status: 'approved',
      reconcileOk: null,
    },
    {
      ...base,
      id: 'r4',
      formName: '个人所得税表',
      taxType: 'IIT',
      status: 'approved',
      uncertainPriorRun: true,
    },
    { ...base, id: 'r5', formName: '印花税表', taxType: 'STAMP', status: 'approved' },
  ]
  const scriptOf = (taxType: string) =>
    taxType === 'STAMP'
      ? { calibrated: false, steps: [] }
      : { calibrated: true, steps: COMMIT_STEPS }

  it('只挑硬闸门全部通过且脚本已校准的表,其余带阻断原因跳过', () => {
    const plan = planOfficialBatch(rows, scriptOf)
    expect(plan.runnable).toEqual(['r1'])
    const codes = Object.fromEntries(plan.skipped.map((s) => [s.returnId, s.code]))
    expect(codes).toMatchObject({
      r2: 'FILING_RETURN_ALREADY_FILED',
      r3: 'FILING_OFFICIAL_RECONCILE_REQUIRED',
      r4: 'FILING_OFFICIAL_PRIOR_RUN_UNCERTAIN',
      r5: 'FILING_OFFICIAL_SCRIPT_NOT_CALIBRATED',
    })
    expect(plan.skipped).toHaveLength(4)
  })

  it('批量自动报送缺少确认时直接拒绝,不进入查库或浏览器操作', async () => {
    await expect(runFilingOfficialBatch({ confirm: false })).rejects.toMatchObject({
      errorCode: 'FILING_OFFICIAL_CONFIRM_REQUIRED',
    })
  })
})

describe('申报表自动报送前按当前任务金额实时复核', () => {
  const liveRow = {
    formCode: 'GENERIC_TEST',
    taxType: 'OTHER',
    period: '2026-Q4',
    taxableBase: '100.00',
    taxAmount: '10.00',
    payload: {
      lines: [
        { code: 'taxable_base', name: '计税依据', amount: '100.00' },
        { code: 'tax_amount', name: '应纳税额', amount: '10.00' },
      ],
      totals: { taxableBase: '100.00', taxAmount: '10.00' },
    },
  }

  it('任务当前金额与申报表一致时实时复核通过', () => {
    expect(
      isReturnAutoCheckOkForCurrentTask(liveRow, { taxableBase: '100', taxAmount: '10' }),
    ).toBe(true)
  })

  it('任务金额生成后被改动时旧申报表实时复核不通过', () => {
    expect(
      isReturnAutoCheckOkForCurrentTask(liveRow, { taxableBase: '100', taxAmount: '20' }),
    ).toBe(false)
    expect(
      isReturnAutoCheckOkForCurrentTask(liveRow, { taxableBase: '120', taxAmount: '10' }),
    ).toBe(false)
  })

  it('任务不存在或金额缺失时拒绝通过实时复核', () => {
    expect(isReturnAutoCheckOkForCurrentTask(liveRow, null)).toBe(false)
    expect(isReturnAutoCheckOkForCurrentTask(liveRow, { taxableBase: null, taxAmount: '10' })).toBe(
      false,
    )
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
