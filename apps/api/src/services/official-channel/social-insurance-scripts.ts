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
  salary: '年度缴费工资申报',
  personnel: '参保人员增减',
  personnel_change: '参保人员信息变更',
  declaration: '单位社保申报',
  assessment: '费款核定',
  payment: '费款缴款',
  proof: '开具完税/缴费证明',
  records: '申报与缴费记录',
  agreement: '三方协议',
  statistics: '查询统计',
  project: '工程项目与多单位',
  transfer: '数据导入导出',
  refund: '退费申请',
  personal: '个人灵活就业/居民缴费',
}

export const TAX_PORTAL_ENTRY = 'https://etax.chinatax.gov.cn/'

/** 每份脚本都要能独立跑:先回到官方入口,确认已登录,再进具体模块 */
function portalPreamble(): OfficialStep[] {
  return [
    { type: 'goto', url: TAX_PORTAL_ENTRY },
    { type: 'waitFor', expression: "document.readyState === 'complete'", timeoutMs: 30000 },
    { type: 'assertText', expression: 'document.body.innerText', expect: '登录' },
  ]
}

/** 查询类事项没有受理编号,取一段页面摘要作为官方结果 */
function summaryStep(): OfficialStep {
  return {
    type: 'extract',
    name: 'summary',
    expression: "document.body.innerText.replace(/\\s+/g, ' ').slice(0, 300)",
  }
}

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
    ...portalPreamble(),
    { type: 'clickText', text: '社保费' },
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
    ...portalPreamble(),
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

function salaryDraft(): OfficialStep[] {
  return [
    ...portalPreamble(),
    { type: 'clickText', text: '缴费工资申报' },
    { type: 'waitFor', expression: "document.body.innerText.includes('缴费工资')", timeoutMs: 30000 },
    { type: 'clickText', text: '单位职工缴费工资申报' },
    {
      type: 'extract',
      name: 'officialRef',
      expression:
        "(document.body.innerText.match(/受理编号[:：]?[\\s]*([A-Za-z0-9\\-]{6,})/) || [])[1] || ''",
      expect: '^[A-Za-z0-9-]{6,}$',
    },
  ]
}

function personnelDraft(): OfficialStep[] {
  return [
    ...portalPreamble(),
    { type: 'clickText', text: '参保人员' },
    { type: 'clickText', text: '人员增减' },
    { type: 'waitFor', expression: "document.body.innerText.includes('新增')", timeoutMs: 30000 },
    {
      type: 'extract',
      name: 'officialRef',
      expression:
        "(document.body.innerText.match(/受理编号[:：]?[\\s]*([A-Za-z0-9\\-]{6,})/) || [])[1] || ''",
      expect: '^[A-Za-z0-9-]{6,}$',
    },
  ]
}

/** 查询类:进入指定菜单、确认页面已切换,再取回页面摘要 */
function queryDraft(menu: string, anchor: string): OfficialStep[] {
  return [
    ...portalPreamble(),
    { type: 'clickText', text: '社保费' },
    { type: 'clickText', text: menu },
    { type: 'waitFor', expression: `document.body.innerText.includes('${anchor}')`, timeoutMs: 30000 },
    summaryStep(),
  ]
}

function recordsDraft(): OfficialStep[] {
  return queryDraft('申报查询', '申报日期')
}

function agreementDraft(): OfficialStep[] {
  return queryDraft('三方协议', '协议状态')
}

function statisticsDraft(): OfficialStep[] {
  return queryDraft('查询统计', '统计')
}

function projectDraft(): OfficialStep[] {
  return queryDraft('工程项目', '工程项目')
}

function transferDraft(): OfficialStep[] {
  return queryDraft('数据导入', '导入')
}

function personalDraft(): OfficialStep[] {
  return queryDraft('灵活就业人员社保费', '缴费')
}

function personnelChangeDraft(): OfficialStep[] {
  return [
    ...portalPreamble(),
    { type: 'clickText', text: '参保人员' },
    { type: 'clickText', text: '人员信息变更' },
    { type: 'waitFor', expression: "document.body.innerText.includes('变更')", timeoutMs: 30000 },
    {
      type: 'extract',
      name: 'officialRef',
      expression:
        "(document.body.innerText.match(/受理编号[:：]?[\\s]*([A-Za-z0-9\\-]{6,})/) || [])[1] || ''",
      expect: '^[A-Za-z0-9-]{6,}$',
    },
  ]
}

function assessmentDraft(): OfficialStep[] {
  return [
    ...portalPreamble(),
    { type: 'clickText', text: '社保费' },
    { type: 'clickText', text: '费款核定' },
    { type: 'waitFor', expression: "document.body.innerText.includes('核定')", timeoutMs: 30000 },
    {
      type: 'extract',
      name: 'officialRef',
      expression:
        "(document.body.innerText.match(/核定(?:编号|单号)[:：]?[\\s]*([A-Za-z0-9\\-]{6,})/) || [])[1] || ''",
      expect: '^[A-Za-z0-9-]{6,}$',
    },
  ]
}

function refundDraft(): OfficialStep[] {
  return [
    ...portalPreamble(),
    { type: 'clickText', text: '社保费' },
    { type: 'clickText', text: '退费申请' },
    { type: 'waitFor', expression: "document.body.innerText.includes('退费')", timeoutMs: 30000 },
    {
      type: 'extract',
      name: 'officialRef',
      expression:
        "(document.body.innerText.match(/申请(?:编号|单号)[:：]?[\\s]*([A-Za-z0-9\\-]{6,})/) || [])[1] || ''",
      expect: '^[A-Za-z0-9-]{6,}$',
    },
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
  if (jobType === 'salary') {
    return {
      steps: salaryDraft(),
      note: '初稿：年度缴费工资申报，按“缴费工资申报—单位职工缴费工资申报”路径编写，需校准。',
    }
  }
  if (jobType === 'personnel') {
    return {
      steps: personnelDraft(),
      note: '初稿：参保人员增减，按“参保人员—人员增减”路径编写；增减名单需先在人员主档维护，需校准。',
    }
  }
  if (jobType === 'personnel_change') {
    return {
      steps: personnelChangeDraft(),
      note: '初稿：参保人员信息变更（姓名/证件/缴费工资等），按“参保人员—人员信息变更”路径编写，需校准。',
    }
  }
  if (jobType === 'assessment') {
    return {
      steps: assessmentDraft(),
      note: '初稿：费款核定（补缴、基数调整产生的应缴核定），按“社保费—费款核定”路径编写，需校准。',
    }
  }
  if (jobType === 'refund') {
    return {
      steps: refundDraft(),
      note: '初稿：退费申请，按“社保费—退费申请”路径编写；退费到账以国库退回为准，需校准。',
    }
  }
  if (jobType === 'records') {
    return { steps: recordsDraft(), note: '查询类：进入申报查询读取官方记录摘要，只读不办，需校准菜单文字。' }
  }
  if (jobType === 'agreement') {
    return { steps: agreementDraft(), note: '查询类：读取三方协议与协议状态，只读不办（签约仍需税局侧操作），需校准。' }
  }
  if (jobType === 'statistics') {
    return { steps: statisticsDraft(), note: '查询类：读取查询统计结果摘要，只读不办，需校准。' }
  }
  if (jobType === 'project') {
    return {
      steps: projectDraft(),
      note: '查询类：工程项目工伤保险费等按项目参保的入口，只读；多单位切换以税局登录单位为准。',
    }
  }
  if (jobType === 'transfer') {
    return { steps: transferDraft(), note: '工具类：官方数据导入入口，导入模板需从官方下载，本系统只打开入口并读取结果。' }
  }
  if (jobType === 'personal') {
    return {
      steps: personalDraft(),
      note: '个人业务：灵活就业/居民缴费需以个人身份登录电子税务局，单位登录态下无法办理。',
    }
  }
  return { steps: [], note: '未知业务类型' }
}
