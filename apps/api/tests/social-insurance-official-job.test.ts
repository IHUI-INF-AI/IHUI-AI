// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, expect, it } from 'vitest'

import { inspectOfficialEvidence } from '../src/services/official-channel/evidence-guard.js'
import { isOfficialTaxHost, isOfficialTaxUrl } from '../src/services/official-channel/official-domains.js'
import { defaultScriptFor, JOB_TYPE_LABELS } from '../src/services/official-channel/social-insurance-scripts.js'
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

  it('14 类事项都有脚本且结构合法，说明不为空', () => {
    expect(Object.keys(JOB_TYPE_LABELS).sort()).toEqual([...ALL].sort())
    for (const jobType of ALL) {
      const script = defaultScriptFor(jobType)
      expect(script.steps.length).toBeGreaterThan(0)
      expect(validateSteps(script.steps).ok).toBe(true)
      expect(script.note.length).toBeGreaterThan(0)
    }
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
