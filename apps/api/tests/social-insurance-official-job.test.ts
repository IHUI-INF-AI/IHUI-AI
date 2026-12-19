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
  defaultScriptFor,
  isStopJobType,
  JOB_TYPE_LABELS,
  officialJobChannel,
  stopSubjectKind,
} from '../src/services/official-channel/social-insurance-scripts.js'
import {
  decodeDataUrl,
  runSteps,
  substitutePlaceholders,
  validateSteps,
  type OfficialStep,
} from '../src/services/official-channel/step-runner.js'

/** 假的 CDP 会话:只回放预先编排的取值,验证执行器本身而不是真浏览器 */
function fakeSession(answers: unknown[]) {
  const calls: Array<{ method: string; params?: unknown }> = []
  let cursor = 0
  return {
    calls,
    async send(method: string, params?: unknown) {
      calls.push({ method, params })
      return {}
    },
    async evaluate<T>(_expression: string): Promise<T> {
      const value = answers[cursor]
      cursor += 1
      return value as T
    },
  }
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
    await runSteps(session, [{ type: 'clickText', text: '${subjectName}' }], {
      subjectName: '李春川',
    })
    expect(seen).toContain('const needle = "李春川"')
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

  it('19 类事项都有脚本且结构合法，说明不为空', () => {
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
      hrss.steps.some((step) => step.type === 'clickText' && step.text === '单位职工停保登记'),
    ).toBe(true)
    const hrssText = JSON.stringify(hrss.steps)
    expect(hrssText).toContain('${subjectIdCard}')
    expect(hrssText).toContain('${subjectName}')
    expect(hrssText).toContain('${stopReason}')
    expect(hrss.steps.some((step) => step.type === 'extract' && step.name === 'officialRef')).toBe(
      true,
    )

    const medical = defaultScriptFor('medical_stop')
    expect(medical.steps[0]).toMatchObject({
      type: 'goto',
      url: 'https://wt.hs.ybj.jl.gov.cn:18443/hallEnter/#/unitLogin',
    })
    expect(
      medical.steps.some((step) => step.type === 'clickText' && step.text === '参保人员暂停缴费'),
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
      flexHrss.steps.some((step) => step.type === 'clickText' && step.text === '个体人员停保登记'),
    ).toBe(true)
    const flexHrssText = JSON.stringify(flexHrss.steps)
    expect(flexHrssText).toContain('${subjectName}')
    expect(flexHrssText).toContain('${stopReason}')
    expect(flexHrssText).toContain('${stopDate}')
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
        (step) => step.type === 'clickText' && step.text === '灵活就业人员暂停缴费',
      ),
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
        (step) => step.type === 'clickText' && step.text === '城乡居民停保登记',
      ),
    ).toBe(true)
    expect(
      residentMedical.steps.some((step) => step.type === 'extract' && step.name === 'officialRef'),
    ).toBe(true)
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
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
