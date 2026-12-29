// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, expect, it } from 'vitest'

import { inspectOfficialEvidence } from '../src/services/official-channel/evidence-guard.js'
import {
  isOfficialChannelHost,
  isOfficialChannelUrl,
  isOfficialTaxHost,
  isOfficialTaxUrl,
  officialChannelOfUrl,
} from '../src/services/official-channel/official-domains.js'
import {
  checkProfileStopEligibility,
  DEFAULT_STOP_REASON,
  defaultScriptFor,
  defaultStopNoteFor,
  invalidStopReasonMessage,
  isStopJobType,
  isStopReasonRequired,
  JOB_TYPE_LABELS,
  officialJobChannel,
  officialStopReasonFor,
  STOP_REASON_OPTIONS,
  stopNoteDefaultsFor,
  stopReasonOptionsFor,
  stopSubjectKind,
} from '../src/services/official-channel/social-insurance-scripts.js'
import {
  decodeDataUrl,
  isCommitStep,
  runSteps,
  substitutePlaceholders,
  validateSteps,
  type OfficialStep,
} from '../src/services/official-channel/step-runner.js'
import { isUnitMedicalHallLoggedIn } from '../src/services/official-channel/portal-reader.js'

type FakeCdpSession = Parameters<typeof runSteps>[0] & {
  calls: Array<{ method: string; params?: unknown }>
}

/** 假的 CDP 会话:只回放预先编排的取值,验证执行器本身而不是真浏览器 */
function fakeSession(answers: unknown[]): FakeCdpSession {
  const calls: Array<{ method: string; params?: unknown }> = []
  let cursor = 0
  return {
    calls,
    async send(method: string, params?: unknown) {
      calls.push({ method, params })
      return {}
    },
    async evaluate<T>(expression: string): Promise<T> {
      calls.push({ method: 'evaluate', params: expression })
      const value = answers[cursor]
      cursor += 1
      return value as T
    },
    async evaluateObject(): Promise<string | null> {
      return null
    },
    async setFileInputFiles(): Promise<void> {},
    async captureScreenshot(): Promise<Buffer> {
      return Buffer.from([137, 80, 78, 71])
    },
  } as unknown as FakeCdpSession
}

describe('官方税务域名白名单', () => {
  it('只认 https 下的 chinatax.gov.cn 及其子域', () => {
    expect(isOfficialTaxHost('etax.chinatax.gov.cn')).toBe(true)
    expect(isOfficialTaxHost('chinatax.gov.cn')).toBe(true)
    expect(isOfficialTaxHost('ETAX.CHINATAX.GOV.CN')).toBe(true)
    expect(isOfficialTaxUrl('https://etax.chinatax.gov.cn/')).toBe(true)
  })

  it('http、伪造后缀和相似域名一律拒绝', () => {
    expect(isOfficialTaxUrl('http://etax.chinatax.gov.cn/')).toBe(false)
    expect(isOfficialTaxHost('chinatax.gov.cn.evil.com')).toBe(false)
    expect(isOfficialTaxHost('evolchinatax.gov.cn')).toBe(false)
    expect(isOfficialTaxHost('')).toBe(false)
    expect(isOfficialTaxUrl('not a url')).toBe(false)
  })
})

describe('官方渠道域名白名单（税务/人社/医保）', () => {
  it('人社社保平台与医保网厅的 https 域名各自归到对应渠道', () => {
    expect(isOfficialChannelHost('hrss', 'ggfw.jlsi.jl.gov.cn')).toBe(true)
    expect(isOfficialChannelUrl('hrss', 'https://ggfw.jlsi.jl.gov.cn/')).toBe(true)
    expect(
      isOfficialChannelUrl('medical', 'https://wt.hs.ybj.jl.gov.cn:18443/hallEnter/#/unitLogin'),
    ).toBe(true)
    expect(officialChannelOfUrl('https://etax.jilin.chinatax.gov.cn:8443/')).toBe('tax')
    expect(officialChannelOfUrl('https://ggfw.jlsi.jl.gov.cn/')).toBe('hrss')
    expect(officialChannelOfUrl('https://wt.hs.ybj.jl.gov.cn:18443/hallEnter/')).toBe('medical')
  })

  it('渠道不能混用，http 与仿冒后缀都拒绝', () => {
    expect(isOfficialChannelUrl('hrss', 'https://wt.hs.ybj.jl.gov.cn:18443/hallEnter/')).toBe(false)
    expect(isOfficialChannelUrl('medical', 'https://ggfw.jlsi.jl.gov.cn/')).toBe(false)
    expect(isOfficialChannelUrl('hrss', 'http://ggfw.jlsi.jl.gov.cn/')).toBe(false)
    expect(isOfficialChannelHost('hrss', 'ggfw.jlsi.jl.gov.cn.evil.com')).toBe(false)
    expect(isOfficialChannelHost('medical', 'ybj.jl.gov.cn.evil.com')).toBe(false)
    expect(officialChannelOfUrl('https://evil.example.com/')).toBeNull()
  })
})

describe('官方证据闸门', () => {
  const pdf = Buffer.from('%PDF-1.4\n%mock\n')

  it('官方域名下的真实 PDF 通过并给出指纹', () => {
    const result = inspectOfficialEvidence({
      sourceUrl: 'https://etax.chinatax.gov.cn/download/proof.pdf',
      buffer: pdf,
    })
    expect(result.ok).toBe(true)
    expect(result.sha256).toHaveLength(64)
    expect(result.bytes).toBe(pdf.length)
  })

  it('非官方来源、非 PDF、空文件都拒收', () => {
    expect(
      inspectOfficialEvidence({ sourceUrl: 'https://evil.example.com/proof.pdf', buffer: pdf }).ok,
    ).toBe(false)
    expect(
      inspectOfficialEvidence({ sourceUrl: 'http://etax.chinatax.gov.cn/proof.pdf', buffer: pdf }).ok,
    ).toBe(false)
    expect(
      inspectOfficialEvidence({
        sourceUrl: 'https://etax.chinatax.gov.cn/proof.pdf',
        buffer: Buffer.from('<html>fake</html>'),
      }).ok,
    ).toBe(false)
    expect(
      inspectOfficialEvidence({ sourceUrl: 'https://etax.chinatax.gov.cn/proof.pdf', buffer: Buffer.alloc(0) })
        .ok,
    ).toBe(false)
  })

  it('按事项所属渠道核对凭据来源：人社凭据不能算医保凭据', () => {
    expect(
      inspectOfficialEvidence({
        sourceUrl: 'https://ggfw.jlsi.jl.gov.cn/stop.pdf',
        buffer: pdf,
        channel: 'hrss',
      }).ok,
    ).toBe(true)
    expect(
      inspectOfficialEvidence({
        sourceUrl: 'https://ggfw.jlsi.jl.gov.cn/stop.pdf',
        buffer: pdf,
        channel: 'medical',
      }).ok,
    ).toBe(false)
    expect(
      inspectOfficialEvidence({
        sourceUrl: 'https://wt.hs.ybj.jl.gov.cn:18443/stop.pdf',
        buffer: pdf,
        channel: 'medical',
      }).ok,
    ).toBe(true)
  })
})

describe('步骤脚本结构与执行', () => {
  it('空脚本、超长脚本、非法步骤都被拦下', () => {
    expect(validateSteps([]).ok).toBe(false)
    expect(validateSteps(new Array(81).fill({ type: 'sleep', ms: 1 })).ok).toBe(false)
    expect(validateSteps([{ type: 'rm-rf' }]).ok).toBe(false)
    expect(validateSteps([{ type: 'typeByLabel' }]).ok).toBe(false)
  })

  it('占位符替换只做一层，不认识的键原样保留', () => {
    expect(substitutePlaceholders('账期 ${period}', { period: '2026-11' })).toBe('账期 2026-11')
    expect(substitutePlaceholders('${unknown}', {})).toBe('${unknown}')
  })

  it('按脚本点击、取值，并把取到的编号写进结果', async () => {
    const session = fakeSession(['OK', 'SB2026110001'])
    const steps: OfficialStep[] = [
      { type: 'clickText', text: '社会保险费申报' },
      { type: 'extract', expression: 'document.body.innerText', name: 'officialRef', expect: '^SB' },
      { type: 'sleep', ms: 1 },
    ]
    const result = await runSteps(session, steps, { period: '2026-11' })
    expect(result.captured.officialRef).toBe('SB2026110001')
    expect(result.log).toHaveLength(3)
  })

  it('clickText 会把姓名占位符换成真实姓名再点（停保名单按人点）', async () => {
    let seen = ''
    const session = {
      async send() {
        return {}
      },
      async evaluate<T>(expression: string): Promise<T> {
        seen = expression
        return 'OK' as T
      },
    }
    await runSteps(session as unknown as FakeCdpSession, [{ type: 'clickText', text: '${subjectName}' }], {
      subjectName: '李春川',
    })
    expect(seen).toContain('const needles = ["李春川"]')
  })

  it('取不到值、点不到按钮都按失败抛出', async () => {
    await expect(
      runSteps(fakeSession(['MISSING']), [{ type: 'clickText', text: '费款缴纳' }], {}),
    ).rejects.toThrow('页面上没有“费款缴纳”按钮')
    await expect(
      runSteps(fakeSession(['']), [{ type: 'extract', expression: 'document.title', name: 'x' }], {}),
    ).rejects.toThrow('没有取到值')
  })

  it('data URL 能还原成字节', () => {
    const bytes = Buffer.from('%PDF-1.4')
    const dataUrl = `data:application/pdf;base64,${bytes.toString('base64')}`
    const decoded = decodeDataUrl(dataUrl)
    expect(decoded.mime).toBe('application/pdf')
    expect(decoded.bytes.equals(bytes)).toBe(true)
  })

  it('新增步骤类型:候选按钮、下拉、勾选、备注、上传都能通过结构校验，坏脚本被拦下', () => {
    expect(
      validateSteps([
        { type: 'clickAnyText', texts: ['保存', '提交'], commit: true },
        { type: 'selectByLabel', label: '原因', value: '个体人员再就业' },
        { type: 'typeOptionalByLabel', label: '备注', value: '' },
        { type: 'checkRowByText', text: '李春川', optional: true },
        { type: 'clickInGroup', groupText: '单位职工停保登记', text: '在线办理' },
        { type: 'switchTab', urlPattern: 'sbytPortalPage', timeoutMs: 20000 },
        { type: 'uploadFile', index: 0, value: '${material1}', optional: true },
        { type: 'waitForAnyText', texts: ['成功', '受理'] },
        { type: 'assertAnyText', texts: ['已提交'] },
        { type: 'extract', name: 'officialRef', expression: 'x', optional: true },
      ]).ok,
    ).toBe(true)
    expect(validateSteps([{ type: 'clickAnyText', texts: [] }]).ok).toBe(false)
    expect(validateSteps([{ type: 'selectByLabel', label: '原因' }]).ok).toBe(false)
    expect(validateSteps([{ type: 'clickInGroup', groupText: '单位职工停保登记' }]).ok).toBe(false)
    expect(validateSteps([{ type: 'switchTab' }]).ok).toBe(false)
    expect(validateSteps([{ type: 'uploadFile', value: '' }]).ok).toBe(false)
    expect(validateSteps([{ type: 'uploadFile', value: '${material1}' }]).ok).toBe(true)
  })

  it('clickAnyText 可任选候选按钮，可选步骤找不到时跳过而不是阻断', async () => {
    const session = fakeSession(['OK'])
    const ok = await runSteps(session, [{ type: 'clickAnyText', texts: ['保存', '提交'] }], {})
    expect(ok.log[0]).toContain('已点击')
    const skipped = await runSteps(
      fakeSession(['MISSING']),
      [{ type: 'clickAnyText', texts: ['个人登录'], optional: true }],
      {},
    )
    expect(skipped.log[0]).toContain('已跳过')
  })

  it('selectByLabel 找不到选项时列出页面可见选项，方便一次定位官方差异', async () => {
    await expect(
      runSteps(
        fakeSession(['MISSING_OPTION:个体人员再就业 / 人员跨制度转出 / 人员转出统筹范围外']),
        [{ type: 'selectByLabel', label: '原因', value: '随便写的自定义原因' }],
        {},
      ),
    ).rejects.toThrow('页面选项：个体人员再就业 / 人员跨制度转出 / 人员转出统筹范围外')
  })

  it('selectByLabel 遇到停保日期时走日期选择器（滚轮/日历），不再按整段文字硬匹配下拉', async () => {
    const session = fakeSession(['NEED_PICK', 'OK'])
    const result = await runSteps(
      session,
      [{ type: 'selectByLabel', label: '停保日期', value: '2026-12-19' }],
      {},
    )
    expect(result.log[0]).toContain('已选择“停保日期”为“2026-12-19”')
    // 页面脚本字符串必须是合法 JS(类型检查发现不了字符串里的语法错)
    for (const call of session.calls.filter((c) => c.method === 'evaluate')) {
      expect(() => new Function(`return (${String(call.params)})`)).not.toThrow()
    }
    await expect(
      runSteps(
        fakeSession(['NEED_PICK', 'MISSING_OPTION:未能在日历中选到 2026-12-19;面板可见：2026 年 / 12 月 / 19']),
        [{ type: 'selectByLabel', label: '停保日期', value: '2026-12-19' }],
        {},
      ),
    ).rejects.toThrow('未能在日历中选到 2026-12-19')
  })

  it('可选勾选、可选上传、可选提取缺失时均跳过，不把没编号的官方成功页误判失败', async () => {
    const skipped = await runSteps(
      fakeSession(['MISSING_ROW']),
      [{ type: 'checkRowByText', text: '李春川', optional: true }],
      {},
    )
    expect(skipped.log[0]).toContain('已跳过')
    const uploadSkipped = await runSteps(
      fakeSession([]),
      [{ type: 'uploadFile', value: '${material1}', optional: true }],
      {},
    )
    expect(uploadSkipped.log[0]).toContain('已跳过')
    const extractSkipped = await runSteps(
      fakeSession(['']),
      [{ type: 'extract', name: 'officialRef', expression: 'x', optional: true }],
      {},
    )
    expect(extractSkipped.log[0]).toContain('已跳过')
    expect(extractSkipped.captured.officialRef).toBeUndefined()
  })

  it('预检模式在“保存/提交”等提交步骤前停住，绝不继续点提交', async () => {
    expect(isCommitStep({ type: 'clickAnyText', texts: ['保存', '提交'] })).toBe(true)
    expect(isCommitStep({ type: 'clickText', text: '个体人员停保登记' })).toBe(false)
    const session = fakeSession([])
    const result = await runSteps(
      session,
      [
        { type: 'sleep', ms: 1 },
        { type: 'clickAnyText', texts: ['保存', '提交'], commit: true },
        { type: 'sleep', ms: 1 },
      ],
      {},
      { stopBeforeCommit: true },
    )
    expect(result.stoppedBeforeCommit).toEqual({ index: 1, text: '保存 / 提交' })
    expect(result.log.some((line) => line.includes('未发送业务申请'))).toBe(true)
    expect(session.calls.length).toBe(0)
  })
})

describe('全部官方事项的脚本初稿', () => {
  const ALL = [
    'salary',
    'personnel',
    'personnel_change',
    'personnel_stop',
    'medical_stop',
    'flexible_hrss_stop',
    'flexible_medical_stop',
    'resident_medical_stop',
    'unemployment_benefit',
    'unemployment_subsidy',
    'unemployment_funeral_benefit',
    'unemployment_lump_sum',
    'unemployment_transfer_in',
    'unemployment_account_maintain',
    'unemployment_pension_contribution',
    'unemployment_terminate',
    'unemployment_overpay_register',
    'unemployment_overpay_repay',
    'vocational_skill_subsidy',
    'declaration',
    'assessment',
    'payment',
    'proof',
    'records',
    'agreement',
    'statistics',
    'project',
    'transfer',
    'refund',
    'personal',
  ]

  it('30 类事项都有脚本且结构合法，说明不为空', () => {
    expect(Object.keys(JOB_TYPE_LABELS).sort()).toEqual([...ALL].sort())
    for (const jobType of ALL) {
      const script = defaultScriptFor(jobType)
      expect(script.steps.length).toBeGreaterThan(0)
      expect(validateSteps(script.steps).ok).toBe(true)
      expect(script.note.length).toBeGreaterThan(0)
    }
  })

  it('停保两类事项各自归到人社/医保渠道，并把职工信息作为占位符传给步骤', () => {
    expect(officialJobChannel('personnel_stop')).toBe('hrss')
    expect(officialJobChannel('medical_stop')).toBe('medical')
    expect(officialJobChannel('declaration')).toBe('tax')
    expect(isStopJobType('personnel_stop')).toBe(true)
    expect(isStopJobType('medical_stop')).toBe(true)
    expect(isStopJobType('declaration')).toBe(false)

    const hrss = defaultScriptFor('personnel_stop')
    expect(hrss.steps[0]).toMatchObject({ type: 'goto', url: 'https://ggfw.jlsi.jl.gov.cn/' })
    expect(
      hrss.steps.some(
        (step) =>
          step.type === 'clickInGroup' &&
          step.groupText === '单位职工停保登记' &&
          step.text === '在线办理',
      ),
    ).toBe(true)
    expect(
      hrss.steps.some((step) => step.type === 'switchTab' && step.urlPattern === 'sbytPortalPage'),
    ).toBe(true)
    const hrssText = JSON.stringify(hrss.steps)
    expect(hrssText).toContain('${subjectIdCard}')
    expect(hrssText).toContain('${subjectName}')
    expect(hrssText).toContain('${officialStopReason}')
    expect(hrssText).toContain('${stopNote}')
    expect(hrssText).toContain('${material1}')
    expect(
      hrss.steps.some(
        (step) =>
          step.type === 'typeOptionalByLabel' &&
          step.label === '备注' &&
          step.value === '${stopNote}',
      ),
    ).toBe(true)
    expect(hrss.steps.filter((step) => step.type === 'uploadFile').length).toBe(1)
    expect(
      hrss.steps.some((step) => step.type === 'clickText' && step.text === '保存' && step.commit),
    ).toBe(true)
    expect(
      hrss.steps.some(
        (step) =>
          step.type === 'waitForAnyText' && step.texts?.includes('业务已提交'),
      ),
    ).toBe(true)
    expect(hrss.steps.some((step) => step.type === 'extract' && step.name === 'officialRef')).toBe(
      true,
    )
    expect(officialStopReasonFor('personnel_stop', '个人申请停保')).toBe('个人原因解除')
    expect(officialStopReasonFor('personnel_stop', '解除劳动合同')).toBe('用人单位辞退')
    expect(officialStopReasonFor('personnel_stop', '终止劳动合同')).toBe('劳动合同到期')
    expect(officialStopReasonFor('medical_stop', '个人申请停保')).toBe('在职人员解除/终止劳动合同')
    expect(officialStopReasonFor('medical_stop', '解除劳动合同')).toBe('在职人员解除/终止劳动合同')
    expect(officialStopReasonFor('medical_stop', '达到法定退休年龄')).toBe('人员达到享受待遇条件')
    expect(officialStopReasonFor('medical_stop', '其他')).toBe('其他原因中断缴费')

    const medical = defaultScriptFor('medical_stop')
    expect(medical.steps[0]).toMatchObject({
      type: 'goto',
      url: 'https://wt.hs.ybj.jl.gov.cn:18443/hallUnit/#/Home',
    })
    // 官方口径：单位业务 → 职工暂停参保（兼容旧版「参保人员暂停缴费」）→ 查询 → 行内「减员申报」
    expect(
      medical.steps.some(
        (step) =>
          step.type === 'clickAnyText' &&
          step.texts?.includes('职工暂停参保') &&
          step.texts?.includes('参保人员暂停缴费'),
      ),
    ).toBe(true)
    expect(
      medical.steps.some(
        (step) => step.type === 'clickAnyText' && step.texts?.includes('减员申报'),
      ),
    ).toBe(true)
    expect(
      medical.steps.some(
        (step) => step.type === 'selectByLabel' && step.label === '暂停原因',
      ),
    ).toBe(true)
    const medicalUploads = medical.steps.filter((step) => step.type === 'uploadFile')
    expect(medicalUploads).toHaveLength(3)
    expect(medicalUploads.every((step) => step.uploadMode === 'chooser')).toBe(true)
    expect(medicalUploads[0]?.value).toBe('${medicalIdMaterial}')
    expect(medicalUploads[1]?.value).toBe('${medicalFormMaterial}')
    expect(medicalUploads.filter((step) => step.optional).length).toBe(1)
    expect(
      medical.steps.some(
        (step) => step.type === 'clickAnyText' && step.texts?.includes('确定') && step.commit === true,
      ),
    ).toBe(true)
    expect(
      medical.steps.some(
        (step) => step.type === 'waitForAnyText' && step.texts?.includes('处理成功'),
      ),
    ).toBe(true)
    expect(
      medical.steps.some(
        (step) =>
          step.type === 'goto' &&
          step.url === 'https://wt.hs.ybj.jl.gov.cn:18443/hallUnit/#/check-pending-data',
      ),
    ).toBe(true)
    expect(
      medical.steps.some((step) => step.type === 'extract' && step.name === 'summary'),
    ).toBe(true)
    expect(
      medical.steps.some((step) => step.type === 'extract' && step.name === 'officialRef'),
    ).toBe(true)
  })

  it('个人停保三类事项分别归到人社/医保个人网厅，步骤模板带停保原因与停保日期', () => {
    expect(officialJobChannel('flexible_hrss_stop')).toBe('hrss')
    expect(officialJobChannel('flexible_medical_stop')).toBe('medical')
    expect(officialJobChannel('resident_medical_stop')).toBe('medical')
    expect(isStopJobType('flexible_hrss_stop')).toBe(true)
    expect(isStopJobType('flexible_medical_stop')).toBe(true)
    expect(isStopJobType('resident_medical_stop')).toBe(true)
    expect(stopSubjectKind('personnel_stop')).toBe('employee')
    expect(stopSubjectKind('medical_stop')).toBe('employee')
    expect(stopSubjectKind('flexible_hrss_stop')).toBe('profile')
    expect(stopSubjectKind('flexible_medical_stop')).toBe('profile')
    expect(stopSubjectKind('resident_medical_stop')).toBe('profile')
    expect(stopSubjectKind('declaration')).toBeNull()

    const flexHrss = defaultScriptFor('flexible_hrss_stop')
    expect(flexHrss.steps[0]).toMatchObject({
      type: 'goto',
      url: 'https://ggfw.jlsi.jl.gov.cn/',
    })
    expect(
      flexHrss.steps.some((step) => step.type === 'clickAnyText' && step.texts?.includes('个体人员停保登记')),
    ).toBe(true)
    const flexHrssText = JSON.stringify(flexHrss.steps)
    expect(flexHrssText).toContain('${subjectName}')
    expect(flexHrssText).toContain('${stopReason}')
    expect(flexHrssText).toContain('${stopDate}')
    expect(
      flexHrss.steps.some((step) => step.type === 'selectByLabel' && step.label === '原因'),
    ).toBe(true)
    expect(
      flexHrss.steps.some(
        (step) =>
          step.type === 'clickAnyText' &&
          step.texts?.includes('保存') &&
          step.texts?.includes('提交') &&
          step.commit === true,
      ),
    ).toBe(true)
    expect(
      flexHrss.steps.some((step) => step.type === 'extract' && step.name === 'officialRef'),
    ).toBe(true)

    const flexMedical = defaultScriptFor('flexible_medical_stop')
    expect(flexMedical.steps[0]).toMatchObject({
      type: 'goto',
      url: 'https://wt.hs.ybj.jl.gov.cn:18443/hallEnter/#/personLogin',
    })
    expect(
      flexMedical.steps.some(
        (step) => step.type === 'clickAnyText' && step.texts?.includes('灵活就业人员暂停缴费'),
      ),
    ).toBe(true)
    expect(
      flexMedical.steps.some((step) => step.type === 'checkRowByText' && step.text === '${subjectName}'),
    ).toBe(true)
    expect(
      flexMedical.steps.some((step) => step.type === 'clickAnyText' && step.texts?.includes('提交申请')),
    ).toBe(true)
    expect(
      flexMedical.steps.some((step) => step.type === 'extract' && step.name === 'officialRef'),
    ).toBe(true)

    const residentMedical = defaultScriptFor('resident_medical_stop')
    expect(residentMedical.steps[0]).toMatchObject({
      type: 'goto',
      url: 'https://wt.hs.ybj.jl.gov.cn:18443/hallEnter/#/personLogin',
    })
    expect(
      residentMedical.steps.some(
        (step) => step.type === 'clickAnyText' && step.texts?.includes('城乡居民停保登记'),
      ),
    ).toBe(true)
    expect(
      residentMedical.steps.some((step) => step.type === 'selectByLabel' && step.label === '原因'),
    ).toBe(true)
    expect(
      residentMedical.steps.some((step) => step.type === 'typeOptionalByLabel' && step.label === '备注'),
    ).toBe(true)
    expect(
      residentMedical.steps.filter((step) => step.type === 'uploadFile').length,
    ).toBeGreaterThanOrEqual(3)
    expect(
      residentMedical.steps.some((step) => step.type === 'extract' && step.name === 'officialRef'),
    ).toBe(true)
  })

  it('单位职工停保必须由用户按真实离职情形选择，不默认个人申请停保', () => {
    expect(stopReasonOptionsFor('personnel_stop')).toEqual([
      '单位辞退或单位提出解除劳动合同',
      '个人主动辞职',
      '劳动合同到期终止',
      '达到法定退休年龄',
      '其他',
    ])
    expect(stopReasonOptionsFor('medical_stop')).toEqual(stopReasonOptionsFor('personnel_stop'))
    expect(DEFAULT_STOP_REASON.personnel_stop).toBe('')
    expect(DEFAULT_STOP_REASON.medical_stop).toBe('')
    expect(STOP_REASON_OPTIONS.personnel_stop).not.toContain('个人申请停保')
    expect(officialStopReasonFor('personnel_stop', '单位辞退或单位提出解除劳动合同')).toBe('用人单位辞退')
    expect(officialStopReasonFor('personnel_stop', '个人主动辞职')).toBe('个人原因解除')
    expect(officialStopReasonFor('personnel_stop', '劳动合同到期终止')).toBe('劳动合同到期')
    expect(officialStopReasonFor('medical_stop', '单位辞退或单位提出解除劳动合同')).toBe('在职人员解除/终止劳动合同')
    expect(officialStopReasonFor('medical_stop', '个人主动辞职')).toBe('在职人员解除/终止劳动合同')
    // 旧任务/旧调用传历史简写仍兼容映射，但界面选项不再展示
    expect(officialStopReasonFor('personnel_stop', '解除劳动合同')).toBe('用人单位辞退')
    expect(officialStopReasonFor('personnel_stop', '个人申请停保')).toBe('个人原因解除')
  })

  it('停保官方原因选项目录与官方页面口径一致', () => {
    expect(stopReasonOptionsFor('flexible_hrss_stop')).toEqual(
      expect.arrayContaining(['个体人员再就业', '人员跨制度转出', '人员转出统筹范围外']),
    )
    expect(stopReasonOptionsFor('resident_medical_stop')).toContain('其他原因中断缴费')
    expect(isStopReasonRequired('flexible_hrss_stop')).toBe(true)
    expect(isStopReasonRequired('resident_medical_stop')).toBe(true)
    expect(isStopReasonRequired('flexible_medical_stop')).toBe(false)
  })

  it('停保原因必须是官方选项之一：转义字面量等乱码原因会被拒绝并列出可选原因', () => {
    expect(invalidStopReasonMessage('personnel_stop', '解除劳动合同')).toBeNull()
    expect(invalidStopReasonMessage('medical_stop', '个人申请停保')).toBeNull()
    expect(invalidStopReasonMessage('personnel_stop', null)).toBeNull()
    const escapedLiteral = '\\u89e3\\u9664\\u52b3\\u52a8\\u5408\\u540c'
    const message = invalidStopReasonMessage('personnel_stop', escapedLiteral)
    expect(message).toContain('不在官方选项中')
    expect(message).toContain('解除劳动合同')
    expect(message).toContain('达到法定退休年龄')
    expect(invalidStopReasonMessage('medical_stop', escapedLiteral)).toContain('不在官方选项中')
  })

  it('医保单位网厅登录判断只认已进入单位业务界面的页面，与个人网厅互不冒充', () => {
    const unitHall = {
      url: 'https://wt.hs.ybj.jl.gov.cn:18443/hallEnter/#/unitIndex',
      title: '单位网厅',
      text: '单位业务 参保人员暂停缴费 职工暂停参保 减员申报',
    }
    expect(isUnitMedicalHallLoggedIn(unitHall)).toBe(true)
    expect(
      isUnitMedicalHallLoggedIn({
        ...unitHall,
        url: 'https://wt.hs.ybj.jl.gov.cn:18443/hallEnter/#/unitLogin',
      }),
    ).toBe(false)
    expect(
      isUnitMedicalHallLoggedIn({
        ...unitHall,
        url: 'https://wt.hs.ybj.jl.gov.cn:18443/hallPersonal/#/InsuranceHisList',
      }),
    ).toBe(false)
    expect(
      isUnitMedicalHallLoggedIn({
        ...unitHall,
        text: '欢迎使用网上服务大厅 进入单位网厅 进入个人网厅',
      }),
    ).toBe(false)
    expect(isUnitMedicalHallLoggedIn({ url: 'https://www.aizhs.top/', text: '单位业务' })).toBe(
      false,
    )
  })

  it('个人停保资格按参保身份和险种状态判定，不允许跨身份或重复停保', () => {
    const flexibleActive = {
      insuredType: 'flexible',
      pensionStatus: 'active',
      medicalStatus: 'active',
    }
    expect(checkProfileStopEligibility('flexible_hrss_stop', flexibleActive)).toEqual({ ok: true })
    expect(checkProfileStopEligibility('flexible_medical_stop', flexibleActive)).toEqual({
      ok: true,
    })
    expect(
      checkProfileStopEligibility('flexible_hrss_stop', {
        ...flexibleActive,
        pensionStatus: 'suspended',
      }),
    ).toMatchObject({ ok: false, code: 'PROFILE_ALREADY_STOPPED' })
    expect(
      checkProfileStopEligibility('flexible_medical_stop', {
        ...flexibleActive,
        medicalStatus: 'none',
      }),
    ).toMatchObject({ ok: false, code: 'PROFILE_NOT_ENROLLED' })
    expect(
      checkProfileStopEligibility('flexible_hrss_stop', {
        insuredType: 'unit',
        pensionStatus: 'active',
        medicalStatus: 'active',
      }),
    ).toMatchObject({ ok: false, code: 'PROFILE_INSURED_TYPE_MISMATCH' })
    expect(
      checkProfileStopEligibility('resident_medical_stop', {
        insuredType: 'resident',
        pensionStatus: 'none',
        medicalStatus: 'active',
      }),
    ).toEqual({ ok: true })
    expect(
      checkProfileStopEligibility('resident_medical_stop', {
        insuredType: 'flexible',
        pensionStatus: 'active',
        medicalStatus: 'active',
      }),
    ).toMatchObject({ ok: false, code: 'PROFILE_INSURED_TYPE_MISMATCH' })
  })

  it('缴款脚本先确认登录再进单位社保费扣款，避免在别的页面瞎点', () => {
    const steps = defaultScriptFor('payment').steps
    const types = steps.map((step) => step.type)
    expect(types.indexOf('assertText')).toBeLessThan(types.indexOf('clickText'))
    expect(steps.some((step) => step.type === 'clickText' && step.text === '单位社保费扣款')).toBe(
      true,
    )
    expect(steps.some((step) => step.type === 'clickText' && step.text === '三方协议扣款')).toBe(
      true,
    )
  })

  it('失业保险金申领脚本走人社个人网厅并先确认告知后再提交', () => {
    const script = defaultScriptFor('unemployment_benefit')
    expect(script.steps[0]).toMatchObject({ type: 'goto', url: 'https://ggfw.jlsi.jl.gov.cn/' })
    expect(officialJobChannel('unemployment_benefit')).toBe('hrss')
    const text = JSON.stringify(script.steps)
    expect(text).toContain('个人登录')
    expect(text).toContain('失业保险金申领')
    expect(text).toContain('失业保险金申领告知')
    expect(text).toContain('我已人身阅读并理解以上内容，同意并接受以上条款')
    expect(script.steps.some((step) => step.type === 'clickAnyText' && step.texts?.includes('下一步'))).toBe(
      true,
    )
    const save = script.steps.find((step) => step.type === 'clickAnyText' && step.texts?.includes('保存'))
    expect(save?.commit).toBe(true)
    expect(text).toContain('业务已提交')
    expect(text).toContain('搜索你想了解的服务')
    expect(text).toContain('.searchIcon')
    expect(script.steps.some((step) => step.type === 'typeByLabel' && step.label === '搜索你想了解的服务')).toBe(
      true,
    )
    for (const [jobType, title] of [
      ['unemployment_subsidy', '失业补助金申领'],
      ['unemployment_funeral_benefit', '养老失业丧葬费和抚恤金申领'],
      ['unemployment_lump_sum', '失业待遇一次性支付'],
      ['unemployment_transfer_in', '失业保险转入申请'],
      ['unemployment_account_maintain', '失业保险待遇发放账户变更'],
    ] as const) {
      expect(officialJobChannel(jobType)).toBe('hrss')
      expect(JSON.stringify(defaultScriptFor(jobType).steps)).toContain(title)
    }
  })

  it('居民医保停保按官方答复自动带出固定备注，其它原因与其事项不误填', () => {
    expect(defaultStopNoteFor('resident_medical_stop', '其他原因中断缴费')).toBe(
      '转参加灵活就业职工保险',
    )
    expect(defaultStopNoteFor('resident_medical_stop', '转参加职工医保')).toBe('')
    expect(defaultStopNoteFor('flexible_medical_stop', '其他原因中断缴费')).toBe('')
    expect(defaultStopNoteFor('resident_medical_stop', '')).toBe('')
    expect(defaultStopNoteFor('medical_stop', '个人申请停保')).toBe('个人申请停保')
    expect(defaultStopNoteFor('medical_stop', '其他')).toBe('')
    expect(stopNoteDefaultsFor('resident_medical_stop')).toEqual({
      其他原因中断缴费: '转参加灵活就业职工保险',
    })
    expect(stopNoteDefaultsFor('flexible_medical_stop')).toEqual({})
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
