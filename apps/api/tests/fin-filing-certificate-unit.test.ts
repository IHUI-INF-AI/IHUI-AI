// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { join, resolve } from 'node:path'

import { describe, expect, it } from 'vitest'

import {
  buildCertificateVars,
  buildCertificateVoucherAttachment,
  certificateArchivePath,
  certificateArchiveRelPath,
  certificateScriptKey,
  certificateVoucherFileId,
  evaluateCertificateReadiness,
  isPathInsideDir,
  planCertificateBatch,
  publicCertificateMeta,
  readTaxCertificateMeta,
  validateCertificateScriptSteps,
  type CertificateBatchRow,
  type CertificateBatchScript,
  type TaxCertificateMeta,
} from '../src/services/fin-accounting/filing-certificate-service.js'
import {
  buildOfficialScanGuidance,
  type TaxPageScan,
} from '../src/services/fin-accounting/filing-official-service.js'
import { inspectOfficialEvidence } from '../src/services/official-channel/evidence-guard.js'
import type { OfficialStep } from '../src/services/official-channel/step-runner.js'

const VALID_CERTIFICATE_STEPS: OfficialStep[] = [
  { type: 'clickText', text: '证明开具' },
  { type: 'waitForAnyText', texts: ['税收完税证明'] },
  {
    type: 'extract',
    name: 'certificateUrl',
    expression: "document.querySelector('#download')?.getAttribute('href') || ''",
  },
  { type: 'fetchFile', name: 'certificate', url: '${certificateUrl}' },
]

const TASK = {
  id: '00000000-0000-4000-8000-000000000021',
  clientId: '00000000-0000-4000-8000-000000000022',
  taxType: 'VAT',
  period: '2026-11',
  taxAmount: '13000.00',
  paidAmount: '13000.00',
  receiptNo: 'TAX-202611-0002',
}

const VALID_META: TaxCertificateMeta = {
  ok: true,
  path: 'tax-certificates/2026-11/00000000-0000-4000-8000-000000000021.pdf',
  sha256: 'a'.repeat(64),
  sourceUrl: 'https://etax.jl.chinatax.gov.cn/download/tax-proof.pdf',
  bytes: 20480,
  mime: 'application/pdf',
  officialRef: 'NO-202611-0001',
  summary: '完税证明下载成功',
  capturedAt: '2026-12-25T08:00:00.000Z',
  by: '00000000-0000-4000-8000-000000000099',
  scriptKey: 'cert_VAT',
  scriptVersion: 2,
}

function readiness(overrides: Partial<Parameters<typeof evaluateCertificateReadiness>[0]> = {}) {
  return evaluateCertificateReadiness({
    status: 'accepted',
    calibrated: true,
    steps: VALID_CERTIFICATE_STEPS,
    taxAmountCents: 1300000,
    paidAmountCents: 1300000,
    ...overrides,
  })
}

describe('完税凭证脚本键与变量', () => {
  it('按税种生成 cert_ 键且与申报 tx_/缴款 pay_ 隔离、不超过 20 字符', () => {
    expect(certificateScriptKey('VAT')).toBe('cert_VAT')
    expect(certificateScriptKey('VEHICLE_VESSEL')).toBe('cert_VEHICLE_VESSEL')
    expect(certificateScriptKey('culture/fee')).toBe('cert_CULTURE_FEE')
    expect(certificateScriptKey('a-very-long-tax-type-name').length).toBeLessThanOrEqual(20)
    expect(certificateScriptKey('')).toBe('cert_OTHER')
    expect(certificateScriptKey('VAT')).not.toBe('tx_VAT')
    expect(certificateScriptKey('VAT')).not.toBe('pay_VAT')
  })

  it('脚本变量复用缴款变量并补充凭证类型与已缴税额', () => {
    const vars = buildCertificateVars(TASK)
    expect(vars['taskId']).toBe(TASK.id)
    expect(vars['period']).toBe('2026-11')
    expect(vars['taxType']).toBe('VAT')
    expect(vars['taxAmount']).toBe('13000.00')
    expect(vars['paidAmount']).toBe('13000.00')
    expect(vars['receiptNo']).toBe('TAX-202611-0002')
    expect(vars['certificateType']).toBe('税收完税证明')
  })
})

describe('完税凭证脚本安全校验', () => {
  it('允许查询、开具与下载，必须包含 name=certificate 的 fetchFile', () => {
    const checked = validateCertificateScriptSteps(VALID_CERTIFICATE_STEPS)
    expect(checked.ok).toBe(true)
    if (checked.ok) expect(checked.steps).toHaveLength(VALID_CERTIFICATE_STEPS.length)
  })

  it('导航按钮含保存字样但显式 commit:false 时允许通过', () => {
    const checked = validateCertificateScriptSteps([
      { type: 'clickText', text: '保存草稿', commit: false },
      { type: 'fetchFile', name: 'certificate', url: '${certificateUrl}' },
    ])
    expect(checked.ok).toBe(true)
  })

  it('缺少 fetchFile 或文件变量名不是 certificate 一律拒绝', () => {
    const missing = validateCertificateScriptSteps([{ type: 'clickText', text: '证明开具' }])
    expect(missing.ok).toBe(false)
    if (!missing.ok) expect(missing.code).toBe('FILING_CERTIFICATE_FETCH_STEP_MISSING')

    const wrongName = validateCertificateScriptSteps([
      { type: 'fetchFile', name: 'proof', url: '${certificateUrl}' },
    ])
    expect(wrongName.ok).toBe(false)
    if (!wrongName.ok) expect(wrongName.code).toBe('FILING_CERTIFICATE_FETCH_STEP_MISSING')
  })

  it('禁止缴款/扣款/作废/提交申报类按钮，即使写了 commit:false 也不放行', () => {
    for (const text of ['缴款', '扣款', '作废申报', '提交申报']) {
      const checked = validateCertificateScriptSteps([
        { type: 'clickText', text, commit: false },
        { type: 'fetchFile', name: 'certificate', url: '${certificateUrl}' },
      ])
      expect(checked.ok).toBe(false)
      if (!checked.ok) expect(checked.code).toBe('FILING_CERTIFICATE_SCRIPT_FORBIDDEN_ACTION')
    }
  })

  it('不允许任何提交/保存/确认办理类提交动作混入下载脚本', () => {
    const checked = validateCertificateScriptSteps([
      { type: 'clickText', text: '提交' },
      { type: 'fetchFile', name: 'certificate', url: '${certificateUrl}' },
    ])
    expect(checked.ok).toBe(false)
    if (!checked.ok) expect(checked.code).toBe('FILING_CERTIFICATE_SCRIPT_COMMIT_NOT_ALLOWED')
  })

  it('空脚本或非法步骤类型判为脚本无效', () => {
    const checked = validateCertificateScriptSteps([{ type: 'unknown' }])
    expect(checked.ok).toBe(false)
    if (!checked.ok) expect(checked.code).toBe('FILING_CERTIFICATE_SCRIPT_INVALID')
  })
})

describe('完税凭证自动取回门槛', () => {
  it('已受理、税额>0、已缴税额与应纳税额逐分相等且脚本合规时放行', () => {
    expect(readiness()).toEqual({ ok: true })
  })

  it('未受理任务阻断', () => {
    const result = readiness({ status: 'submitted' })
    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.code).toBe('FILING_CERTIFICATE_TASK_NOT_READY')
  })

  it('零税额与尚未缴款均阻断', () => {
    const zero = readiness({ taxAmountCents: 0, paidAmountCents: 0 })
    expect(zero.ok).toBe(false)
    if (!zero.ok) expect(zero.code).toBe('FILING_CERTIFICATE_NOT_PAID')

    const unpaid = readiness({ paidAmountCents: 0 })
    expect(unpaid.ok).toBe(false)
    if (!unpaid.ok) expect(unpaid.code).toBe('FILING_CERTIFICATE_NOT_PAID')
  })

  it('部分缴款与已缴税额不一致分别阻断', () => {
    const partial = readiness({ paidAmountCents: 500000 })
    expect(partial.ok).toBe(false)
    if (!partial.ok) expect(partial.code).toBe('FILING_CERTIFICATE_PARTIAL_PAID')

    const mismatch = readiness({ paidAmountCents: 1300001 })
    expect(mismatch.ok).toBe(false)
    if (!mismatch.ok) expect(mismatch.code).toBe('FILING_CERTIFICATE_PAID_MISMATCH')
  })

  it('脚本未校准与脚本不合规阻断', () => {
    const uncalibrated = readiness({ calibrated: false })
    expect(uncalibrated.ok).toBe(false)
    if (!uncalibrated.ok) expect(uncalibrated.code).toBe('FILING_CERTIFICATE_SCRIPT_NOT_CALIBRATED')

    const badSteps = readiness({ steps: [{ type: 'clickText', text: '证明开具' }] })
    expect(badSteps.ok).toBe(false)
    if (!badSteps.ok) expect(badSteps.code).toBe('FILING_CERTIFICATE_FETCH_STEP_MISSING')
  })
})

describe('完税凭证归档路径与元数据', () => {
  it('相对路径清洗期间与任务号并始终落在私有归档目录下', () => {
    const rel = certificateArchiveRelPath('../2026-11', '../../task')
    expect(rel.startsWith('tax-certificates/')).toBe(true)
    expect(rel).not.toContain('..')
    expect(rel).not.toContain('\\')
    const root = resolve('/tmp/ihui-private-test')
    const full = certificateArchivePath(root, TASK.period, TASK.id)
    expect(isPathInsideDir(root, full)).toBe(true)
    expect(full).toBe(join(root, 'tax-certificates', '2026-11', `${TASK.id}.pdf`))
    expect(isPathInsideDir(root, resolve(root, '..', 'escape.pdf'))).toBe(false)
    expect(isPathInsideDir(root, root)).toBe(false)
  })

  it('从 receiptPayload 读取已归档元数据并拒绝结构不完整记录', () => {
    const meta = readTaxCertificateMeta({ taxCertificate: VALID_META })
    expect(meta).toEqual(VALID_META)
    expect(readTaxCertificateMeta(null)).toBeNull()
    expect(readTaxCertificateMeta({})).toBeNull()
    expect(readTaxCertificateMeta({ taxCertificate: { ...VALID_META, ok: false } })).toBeNull()
    expect(
      readTaxCertificateMeta({ taxCertificate: { ...VALID_META, sha256: 'short' } }),
    ).toBeNull()
    expect(readTaxCertificateMeta({ taxCertificate: { ...VALID_META, sourceUrl: '' } })).toBeNull()
  })

  it('对外元数据不暴露私有磁盘路径，并给出鉴权下载地址', () => {
    const pub = publicCertificateMeta(TASK.id, VALID_META)
    expect(pub.sha256).toBe(VALID_META.sha256)
    expect(pub.officialRef).toBe(VALID_META.officialRef)
    expect(pub.downloadPath).toBe(
      `/api/fin-accounting/filing-tasks/${TASK.id}/certificate-official/file`,
    )
    expect(Object.keys(pub)).not.toContain('path')
    expect(JSON.stringify(pub)).not.toContain('tax-certificates/')
  })

  it('缴税凭证附件引用使用稳定 fileId、鉴权下载地址与官方文件指纹', () => {
    expect(certificateVoucherFileId(TASK.id)).toBe(`tax-certificate:${TASK.id}`)
    expect(certificateVoucherFileId('a'.repeat(120)).length).toBe(64)

    const input = buildCertificateVoucherAttachment(TASK, VALID_META)
    expect(input.fileId).toBe(`tax-certificate:${TASK.id}`)
    expect(input.fileId.length).toBeLessThanOrEqual(64)
    expect(input.name).toBe('完税凭证-VAT-2026-11.pdf')
    expect(input.url).toBe(`/api/fin-accounting/filing-tasks/${TASK.id}/certificate-official/file`)
    expect(input.mimeType).toBe('application/pdf')
    expect(input.size).toBe(VALID_META.bytes)
    expect(input.sha256).toBe(VALID_META.sha256)
  })
})

describe('完税凭证官方证据闸门', () => {
  it('电子税务局 https 域名下的真实 PDF 才通过', () => {
    const pdf = Buffer.from('%PDF-1.4\n% official tax proof\n', 'latin1')
    const ok = inspectOfficialEvidence({
      sourceUrl: 'https://etax.jl.chinatax.gov.cn/download/tax-proof.pdf',
      buffer: pdf,
      channel: 'tax',
    })
    expect(ok.ok).toBe(true)
    expect(ok.contentType).toBe('pdf')
    expect(ok.sha256).toHaveLength(64)
  })

  it('非电子税务局域名、非 PDF 与空文件均拒收', () => {
    const pdf = Buffer.from('%PDF-1.4\n', 'latin1')
    const fakeHost = inspectOfficialEvidence({
      sourceUrl: 'https://fake.example.com/tax-proof.pdf',
      buffer: pdf,
      channel: 'tax',
    })
    expect(fakeHost.ok).toBe(false)
    expect(fakeHost.reason).toContain('官方渠道域名')

    const notPdf = inspectOfficialEvidence({
      sourceUrl: 'https://etax.jl.chinatax.gov.cn/download/tax-proof.pdf',
      buffer: Buffer.from('<html>not a pdf</html>', 'utf8'),
      channel: 'tax',
    })
    expect(notPdf.ok).toBe(false)
    expect(notPdf.reason).toContain('不是 PDF')

    const empty = inspectOfficialEvidence({
      sourceUrl: 'https://etax.jl.chinatax.gov.cn/download/tax-proof.pdf',
      buffer: Buffer.alloc(0),
      channel: 'tax',
    })
    expect(empty.ok).toBe(false)
  })
})

describe('批量完税凭证补取选单', () => {
  const script: CertificateBatchScript = { calibrated: true, steps: VALID_CERTIFICATE_STEPS }
  const row = (overrides: Partial<CertificateBatchRow> = {}): CertificateBatchRow => ({
    id: 'task-default',
    taxType: 'VAT',
    period: '2026-11',
    status: 'accepted',
    taxAmount: '13000.00',
    paidAmount: '13000.00',
    receiptPayload: null,
    ...overrides,
  })

  it('只把已缴、未归档且脚本已校准的任务列入可执行并保持原顺序', () => {
    const a = row({ id: 'task-a' })
    const b = row({ id: 'task-b', taxType: 'CIT', period: '2026-10' })
    const plan = planCertificateBatch([a, b], () => script)
    expect(plan.total).toBe(2)
    expect(plan.runnable).toEqual(['task-a', 'task-b'])
    expect(plan.skipped).toHaveLength(0)
  })

  it('已归档任务跳过并给出明确原因', () => {
    const archived = row({ id: 'task-archived', receiptPayload: { taxCertificate: VALID_META } })
    const plan = planCertificateBatch([archived], () => script)
    expect(plan.runnable).toHaveLength(0)
    expect(plan.skipped[0]?.taskId).toBe('task-archived')
    expect(plan.skipped[0]?.code).toBe('FILING_CERTIFICATE_ALREADY_ARCHIVED')
  })

  it('未受理、未缴、部分缴与金额异常逐条带原因跳过', () => {
    const rows = [
      row({ id: 'task-unpaid', paidAmount: null }),
      row({ id: 'task-partial', paidAmount: '5000.00' }),
      row({ id: 'task-bad-amount', taxAmount: 'not-a-number' }),
      row({ id: 'task-draft', status: 'draft' }),
    ]
    const plan = planCertificateBatch(rows, () => script)
    expect(plan.runnable).toHaveLength(0)
    expect(plan.skipped.map((item) => item.code)).toEqual([
      'FILING_CERTIFICATE_NOT_PAID',
      'FILING_CERTIFICATE_PARTIAL_PAID',
      'FILING_CERTIFICATE_AMOUNT_INVALID',
      'FILING_CERTIFICATE_TASK_NOT_READY',
    ])
  })

  it('对应税种脚本未校准时跳过，不影响其他已校准税种', () => {
    const rows = [row({ id: 'task-vat', taxType: 'VAT' }), row({ id: 'task-cit', taxType: 'CIT' })]
    const plan = planCertificateBatch(rows, (taxType) =>
      taxType === 'VAT' ? script : { calibrated: false, steps: [] },
    )
    expect(plan.runnable).toEqual(['task-vat'])
    expect(plan.skipped).toHaveLength(1)
    expect(plan.skipped[0]?.taskId).toBe('task-cit')
    expect(plan.skipped[0]?.code).toBe('FILING_CERTIFICATE_SCRIPT_NOT_CALIBRATED')
  })
})

describe('完税凭证扫描指导', () => {
  const scan: TaxPageScan = {
    url: 'https://etax.jl.chinatax.gov.cn/proof',
    title: '税收完税证明',
    text: '税收完税证明',
    buttons: [
      { text: '查询', tag: 'button', disabled: false },
      { text: '缴款', tag: 'button', disabled: false },
      { text: '作废申报', tag: 'button', disabled: false },
    ],
    inputs: [],
    selects: [],
    frames: [],
  }

  it('证书模式提示 fetchFile/name=certificate 规则并警示禁止类按钮', () => {
    const guidance = buildOfficialScanGuidance(scan, { mode: 'certificate' })
    const hints = guidance.stepHints.join('\n')
    expect(hints).toContain('fetchFile')
    expect(hints).toContain('name:"certificate"')
    expect(hints).toContain('certificateUrl')
    expect(hints).toContain('officialRef')
    const warnings = guidance.warnings.join('\n')
    expect(warnings).toContain('缴款/扣款/作废/提交申报类按钮')
    expect(warnings).toContain('只允许查询并下载官方完税证明')
    expect(guidance.summary).toContain('完税凭证页面')
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
