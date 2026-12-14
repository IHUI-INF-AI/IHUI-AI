/**
 * 三类代办业务的步骤脚本模板(2026-12-14)。
 *
 * 模板只是“官方办理路线”的初稿,统一带 `calibrated: false`:
 * 电子税务局各省页面差异很大,拿没在真实页面上跑通过的脚本去点“缴款”,
 * 轻则失败,重则点错按钮。因此模板不执行,只在页面里展示;
 * 校准入口是页面上“查看步骤 → 我已走通并核对 → 标记为已校准”(PUT /unit/official/scripts/:jobType),
 * 由经办人确认后才置 calibrated=true,之后才允许自动执行。
 *
 * 已确认的官方事实:
 *   · 单位社保费申报、费款缴纳、完税/缴费证明开具都在电子税务局(社保费模块);
 *   · 缴款走企业自己签的三方协议扣款,钱从企业账户扣,本系统只负责触发;
 *   · 证明是官方 PDF,只能下载,不能由本系统生成。
 */
import type { OfficialStep } from './step-runner.js'

export const JOB_TYPE_LABELS: Record<string, string> = {
  declaration: '申报',
  payment: '缴款',
  proof: '开具完税/缴费证明',
}

export const TAX_PORTAL_ENTRY = 'https://etax.chinatax.gov.cn/'

function declarationDraft(): OfficialStep[] {
  return [
    { type: 'goto', url: TAX_PORTAL_ENTRY },
    { type: 'waitFor', expression: "document.readyState === 'complete'", timeoutMs: 30000 },
    { type: 'assertText', expression: 'document.body.innerText', expect: '登录' },
    { type: 'clickText', text: '社保费' },
    { type: 'waitFor', expression: "document.body.innerText.includes('申报')", timeoutMs: 30000 },
    { type: 'clickText', text: '单位社会保险费申报' },
    {
      type: 'waitFor',
      expression: "document.body.innerText.includes('${period}')",
      timeoutMs: 30000,
    },
    {
      type: 'extract',
      name: 'officialRef',
      expression:
        "(document.body.innerText.match(/受理编号[:：]?[\\s]*([A-Za-z0-9\\-]{6,})/) || [])[1] || ''",
      expect: '^[A-Za-z0-9-]{6,}$',
    },
  ]
}

function paymentDraft(): OfficialStep[] {
  return [
    { type: 'clickText', text: '费款缴纳' },
    {
      type: 'waitFor',
      expression: "document.body.innerText.includes('三方协议')",
      timeoutMs: 30000,
    },
    { type: 'clickText', text: '三方协议扣款' },
    { type: 'clickText', text: '确认缴款' },
    {
      type: 'waitFor',
      expression: "document.body.innerText.includes('缴款成功')",
      timeoutMs: 45000,
    },
    {
      type: 'extract',
      name: 'officialRef',
      expression:
        "(document.body.innerText.match(/缴款(?:流水|凭证)号[:：]?[\\s]*([A-Za-z0-9\\-]{6,})/) || [])[1] || ''",
      expect: '^[A-Za-z0-9-]{6,}$',
    },
    {
      type: 'extract',
      name: 'amount',
      expression:
        "(document.body.innerText.match(/实缴金额[:：]?[\\s]*([0-9,]+(?:\\.[0-9]{1,2})?)/) || [])[1] || ''",
      expect: '^[0-9,]+',
    },
  ]
}

function proofDraft(): OfficialStep[] {
  return [
    { type: 'clickText', text: '证明开具' },
    { type: 'clickText', text: '开具税收完税证明' },
    {
      type: 'waitFor',
      expression: "document.body.innerText.includes('${period}')",
      timeoutMs: 30000,
    },
    {
      type: 'extract',
      name: 'certificateUrl',
      expression:
        "(() => { const links = Array.from(document.querySelectorAll('a[href]')); const hit = links.find((a) => /pdf|download|证明/i.test(a.href) || /pdf|download/i.test(a.innerText)); return hit ? new URL(hit.getAttribute('href'), location.href).href : ''; })()",
    },
    { type: 'fetchFile', name: 'certificate', url: '${certificateUrl}' },
  ]
}

export function defaultScriptFor(jobType: string): { steps: OfficialStep[]; note: string } {
  if (jobType === 'declaration') {
    return {
      steps: declarationDraft(),
      note: '初稿：按本省电子税务局“社保费—单位社会保险费申报”路径编写，需在真实页面校准后启用。',
    }
  }
  if (jobType === 'payment') {
    return {
      steps: paymentDraft(),
      note: '初稿：走企业三方协议扣款，需确认协议已签、账户余额充足，并在真实页面校准后启用。',
    }
  }
  if (jobType === 'proof') {
    return {
      steps: proofDraft(),
      note: '初稿：从官方页面下载完税/缴费证明 PDF，本系统只保存官方文件、不生成凭证。',
    }
  }
  return { steps: [], note: '未知业务类型' }
}
