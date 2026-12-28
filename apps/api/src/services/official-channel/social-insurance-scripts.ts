// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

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
import type { OfficialChannel } from './official-domains.js'
import type { OfficialStep } from './step-runner.js'

export const JOB_TYPE_LABELS: Record<string, string> = {
  salary: '年度缴费工资申报',
  personnel: '参保人员增减',
  personnel_change: '参保人员信息变更',
  personnel_stop: '单位职工停保登记（社保）',
  medical_stop: '参保人员暂停缴费（医保）',
  flexible_hrss_stop: '灵活就业人员停保登记（社保）',
  flexible_medical_stop: '灵活就业人员暂停缴费（医保）',
  resident_medical_stop: '城乡居民停保登记（医保）',
  unemployment_benefit: '失业保险金申领',
  unemployment_subsidy: '失业补助金申领',
  unemployment_funeral_benefit: '养老失业丧葬费和抚恤金申领',
  unemployment_lump_sum: '失业待遇一次性支付',
  unemployment_transfer_in: '失业保险转入申请',
  unemployment_account_maintain: '失业保险待遇发放账户变更',
  unemployment_pension_contribution: '大龄领金人员基本养老保险费核定',
  unemployment_terminate: '失业待遇终止',
  unemployment_overpay_register: '失业待遇多领追回登记',
  unemployment_overpay_repay: '失业待遇多领追回办理',
  vocational_skill_subsidy: '职业技能补贴申请',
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

/** 人社个人网厅失业待遇相关事项（含失业保险金申领），均属于个人实名业务，提交前必须由用户核对确认 */
export const UNEMPLOYMENT_SERVICE_TITLES: Record<string, string> = {
  unemployment_benefit: '失业保险金申领',
  unemployment_subsidy: '失业补助金申领',
  unemployment_funeral_benefit: '养老失业丧葬费和抚恤金申领',
  unemployment_lump_sum: '失业待遇一次性支付',
  unemployment_transfer_in: '失业保险转入申请',
  unemployment_account_maintain: '失业保险待遇发放账户变更',
  unemployment_pension_contribution: '大龄领金人员基本养老保险费核定',
  unemployment_terminate: '失业待遇终止',
  unemployment_overpay_register: '失业待遇多领追回登记',
  unemployment_overpay_repay: '失业待遇多领追回办理',
  vocational_skill_subsidy: '职业技能补贴申请',
}
export const UNEMPLOYMENT_SERVICE_JOB_TYPES = new Set(Object.keys(UNEMPLOYMENT_SERVICE_TITLES))

/**
 * 吉林省电子税务局(全国统一规范电子税务局吉林站)。
 *
 * 社保业务的官方入口是「地方特色 → 社保业务」，不是首页的「社保费」菜单
 * —— 依据吉林省税务局 2025 年第 9 号通告里年度缴费工资申报的操作路径。
 */
export const TAX_PORTAL_ENTRY = 'https://etax.jilin.chinatax.gov.cn:8443/'

/**
 * 吉林省社会保险公共服务平台:养老、失业、工伤的增减员都在这里办。
 * 企业登录会跳到吉林省统一身份认证,用“吉事办”APP 扫码。
 */
export const HRSS_PORTAL_ENTRY = 'https://ggfw.jlsi.jl.gov.cn/'

/**
 * 吉林省医疗保障信息平台网上服务大厅:医疗、生育的增减员在这里办,
 * 单位经办人账号登录,每月 1—20 日受理。
 */
export const MEDICAL_PORTAL_ENTRY =
  'https://wt.hs.ybj.jl.gov.cn:18443/hallEnter/#/unitLogin'

/**
 * 医保个人网厅:灵活就业人员暂停缴费、城乡居民停保登记等个人业务在这里办,
 * 用“国家医保服务平台”APP 扫码登录个人账号(个人网厅与单位网厅同一大厅)。
 */
export const MEDICAL_PERSONAL_PORTAL_ENTRY =
  'https://wt.hs.ybj.jl.gov.cn:18443/hallEnter/#/personLogin'

/** 人社个人网厅与单位共用吉林省社会保险公共服务平台入口,进页面选“个人登录”(吉事办扫码) */
export const HRSS_PERSONAL_PORTAL_ENTRY = HRSS_PORTAL_ENTRY

/** 每类事项在哪个官方平台办理:税务、人社(社保)、医保 */
const OFFICIAL_JOB_CHANNEL: Record<string, OfficialChannel> = {
  salary: 'tax',
  personnel: 'tax',
  personnel_change: 'tax',
  personnel_stop: 'hrss',
  medical_stop: 'medical',
  flexible_hrss_stop: 'hrss',
  flexible_medical_stop: 'medical',
  resident_medical_stop: 'medical',
  unemployment_benefit: 'hrss',
  unemployment_subsidy: 'hrss',
  unemployment_funeral_benefit: 'hrss',
  unemployment_lump_sum: 'hrss',
  unemployment_transfer_in: 'hrss',
  unemployment_account_maintain: 'hrss',
  unemployment_pension_contribution: 'hrss',
  unemployment_terminate: 'hrss',
  unemployment_overpay_register: 'hrss',
  unemployment_overpay_repay: 'hrss',
  vocational_skill_subsidy: 'hrss',
  declaration: 'tax',
  assessment: 'tax',
  payment: 'tax',
  proof: 'tax',
  records: 'tax',
  agreement: 'tax',
  statistics: 'tax',
  project: 'tax',
  transfer: 'tax',
  refund: 'tax',
  personal: 'tax',
}

/** 单位职工停保类事项:必须指定职工档案,成功后把结果写回职工台账 */
const EMPLOYEE_STOP_JOB_TYPES = new Set<string>(['personnel_stop', 'medical_stop'])

/** 个人停保类事项:必须指定个人参保档案,成功后把结果写回个人台账 */
export const PROFILE_STOP_JOB_TYPES = new Set<string>([
  'flexible_hrss_stop',
  'flexible_medical_stop',
  'resident_medical_stop',
])

/** 全部停保类事项 */
const STOP_JOB_TYPES = new Set<string>([
  ...EMPLOYEE_STOP_JOB_TYPES,
  ...PROFILE_STOP_JOB_TYPES,
])

type StopSubjectKind = 'employee' | 'profile'

/**
 * 停保原因官方口径(2026-12-19 对照官方页面与官方答复整理):
 *   · 人社「个体人员停保登记」页面实证选项:个体人员再就业 / 人员跨制度转出 / 人员转出统筹范围外;
 *   · 医保个人网厅暂停原因官方答复:可选“其他原因中断缴费”,备注填写“转参加灵活就业职工保险”。
 * 页面实际选项以预检/校准时的下拉内容为准;找不到选项会原样列出页面可见选项。
 */
/**
 * 单位职工停保的“实际离职情形”选项(界面必须由用户按真实情况选择，不再默认“个人申请停保”)。
 * 官方页面只认映射后的原因编码；这里把单位原因和个人原因拆开问清楚，避免默认个人原因影响失业金认定。
 */
const EMPLOYEE_STOP_REASON_OPTIONS = [
  '单位辞退或单位提出解除劳动合同',
  '个人主动辞职',
  '劳动合同到期终止',
  '达到法定退休年龄',
  '其他',
]

export const STOP_REASON_OPTIONS: Record<string, string[]> = {
  personnel_stop: EMPLOYEE_STOP_REASON_OPTIONS,
  medical_stop: EMPLOYEE_STOP_REASON_OPTIONS,
  flexible_hrss_stop: ['个体人员再就业', '人员跨制度转出', '人员转出统筹范围外', '其他'],
  flexible_medical_stop: ['其他原因中断缴费', '转参加职工医保', '出国（境）定居', '死亡', '其他'],
  resident_medical_stop: ['其他原因中断缴费', '转参加职工医保', '出国（境）定居', '死亡', '其他'],
}

export const DEFAULT_STOP_REASON: Record<string, string> = {
  // 单位职工停保不设默认原因:必须由用户按真实离职情形显式选择，服务端缺省即拒绝
  personnel_stop: '',
  medical_stop: '',
  flexible_hrss_stop: '个体人员再就业',
  flexible_medical_stop: '其他原因中断缴费',
  resident_medical_stop: '其他原因中断缴费',
}

/**
 * 人社「单位职工停保登记」官方下拉的真实选项(2026-12-27 线上页面取证):
 * 人员被判刑收监执行 / 人员达到享受养老待遇条件 / 劳动合同到期 / 用人单位辞退 /
 * 其他原因中断缴费 / 个人原因解除 / 死亡 / 到龄停保 / 工作关系调转 / 无附件停保。
 * 我方简化原因到官方原因的映射集中在这里一份，脚本与页面展示共用。
 */
const HRSS_PERSONNEL_STOP_REASON_MAP: Record<string, string> = {
  单位辞退或单位提出解除劳动合同: '用人单位辞退',
  个人主动辞职: '个人原因解除',
  劳动合同到期终止: '劳动合同到期',
  达到法定退休年龄: '人员达到享受养老待遇条件',
  其他: '其他原因中断缴费',
  // 兼容历史任务/旧调用仍可能传入的简化原因
  个人申请停保: '个人原因解除',
  解除劳动合同: '用人单位辞退',
  终止劳动合同: '劳动合同到期',
  用人单位辞退: '用人单位辞退',
  个人原因解除: '个人原因解除',
  劳动合同到期: '劳动合同到期',
  人员达到享受养老待遇条件: '人员达到享受养老待遇条件',
  其他原因中断缴费: '其他原因中断缴费',
}

/**
 * 医保单位网厅「职工暂停参保」官方页面暂停原因真实选项(2026-12-27 线上页面取证):
 * 在职人员解除/终止劳动合同、人员统筹范围内转出、人员参军、人员上学、
 * 人员被判刑收监执行或被劳动教养、人员失踪、停薪留职、人员达到享受待遇条件、
 * 成建制转出、打印参保凭证、其他原因中断缴费。
 * 我方简化原因到官方原因的映射集中在这里一份，脚本与页面展示共用。
 */
export const MEDICAL_UNIT_STOP_REASON_MAP: Record<string, string> = {
  单位辞退或单位提出解除劳动合同: '在职人员解除/终止劳动合同',
  个人主动辞职: '在职人员解除/终止劳动合同',
  劳动合同到期终止: '在职人员解除/终止劳动合同',
  达到法定退休年龄: '人员达到享受待遇条件',
  其他: '其他原因中断缴费',
  // 兼容历史任务/旧调用
  个人申请停保: '在职人员解除/终止劳动合同',
  解除劳动合同: '在职人员解除/终止劳动合同',
  终止劳动合同: '在职人员解除/终止劳动合同',
  其他原因中断缴费: '其他原因中断缴费',
}

/** 把代办任务里选的原因换成官方页面上的下拉选项文字;其他渠道原样返回 */
export function officialStopReasonFor(jobType: string, reason: string | null | undefined): string {
  const value = (reason ?? '').trim()
  if (jobType === 'personnel_stop') return HRSS_PERSONNEL_STOP_REASON_MAP[value] ?? value
  if (jobType === 'medical_stop') return MEDICAL_UNIT_STOP_REASON_MAP[value] ?? value
  return value
}

export const STOP_NOTE_HINT: Record<string, string> = {
  flexible_hrss_stop: '非必填；如官方要求补充说明可填写，例如“已与单位建立劳动关系”。',
  flexible_medical_stop: '非必填；如官方要求备注可填写，例如“转参加职工医保”。',
  resident_medical_stop: '暂停原因选“其他原因中断缴费”时，按官方答复在备注填写“转参加灵活就业职工保险”。',
}

/**
 * 官方答复明确的停保备注默认值：按“事项 + 停保原因”自动带出，
 * 用户未填写备注时前后端都使用这一份，不再让人手抄官方固定话术。
 */
const STOP_NOTE_DEFAULTS: Record<string, Record<string, string>> = {
  medical_stop: {
    个人申请停保: '个人申请停保',
  },
  resident_medical_stop: {
    其他原因中断缴费: '转参加灵活就业职工保险',
  },
}

export function stopNoteDefaultsFor(jobType: string): Record<string, string> {
  return { ...(STOP_NOTE_DEFAULTS[jobType] ?? {}) }
}

export function defaultStopNoteFor(jobType: string, reason: string | null | undefined): string {
  const key = (reason ?? '').trim()
  if (!key) return ''
  return STOP_NOTE_DEFAULTS[jobType]?.[key] ?? ''
}

export function stopReasonOptionsFor(jobType: string): string[] {
  return STOP_REASON_OPTIONS[jobType] ?? []
}

/**
 * 校验停保原因是否落在官方选项内。
 * 合法、未填或该事项没有选项目录时返回 null；不在目录内返回可直接展示的提示（列出官方可选原因）。
 */
export function invalidStopReasonMessage(jobType: string, reason: string | null | undefined): string | null {
  const value = (reason ?? '').trim()
  if (!value) return null
  const options = stopReasonOptionsFor(jobType)
  if (options.length === 0) return null
  const legacyAliases =
    jobType === 'personnel_stop'
      ? Object.keys(HRSS_PERSONNEL_STOP_REASON_MAP)
      : jobType === 'medical_stop'
        ? Object.keys(MEDICAL_UNIT_STOP_REASON_MAP)
        : []
  if (options.includes(value) || legacyAliases.includes(value)) return null
  return `停保原因「${value}」不在官方选项中，请从以下原因里选：${options.join('、')}`
}

/** 官方页面是否必填停保原因(灵活就业医保暂停缴费部分页面只需勾选后提交,原因选填) */
export function isStopReasonRequired(jobType: string): boolean {
  return jobType === 'flexible_hrss_stop' || jobType === 'resident_medical_stop' || jobType === 'personnel_stop' || jobType === 'medical_stop'
}

/** 停保对象属于职工档案还是个人参保档案;非停保返回 null */
export function stopSubjectKind(jobType: string): StopSubjectKind | null {
  if (EMPLOYEE_STOP_JOB_TYPES.has(jobType)) return 'employee'
  if (PROFILE_STOP_JOB_TYPES.has(jobType)) return 'profile'
  return null
}

interface StopProfileLike {
  insuredType: string
  pensionStatus: string
  medicalStatus: string
}

type ProfileStopEligibility =
  | { ok: true }
  | { ok: false; code: string; message: string }

function insuredTypeLabel(value: string): string {
  if (value === 'unit') return '单位职工'
  if (value === 'resident') return '城乡居民'
  if (value === 'flexible') return '灵活就业'
  return '未知类型'
}

/**
 * 个人参保档案能不能办这类停保(纯规则,服务层与单测共用):
 *   · 灵活就业社保停保:灵活就业身份 + 养老在缴;
 *   · 灵活就业医保停保:灵活就业身份 + 医疗在缴;
 *   · 居民医保停保:城乡居民身份 + 医疗在缴。
 */
export function checkProfileStopEligibility(
  jobType: string,
  profile: StopProfileLike,
): ProfileStopEligibility {
  const check = (
    insuredType: 'flexible' | 'resident',
    statusField: 'pensionStatus' | 'medicalStatus',
    insuranceLabel: string,
  ): ProfileStopEligibility => {
    if (profile.insuredType !== insuredType) {
      return {
        ok: false,
        code: 'PROFILE_INSURED_TYPE_MISMATCH',
        message: `当前参保档案是${insuredTypeLabel(profile.insuredType)}，该停保事项只适用于${insuredTypeLabel(insuredType)}参保人员`,
      }
    }
    if (profile[statusField] === 'suspended') {
      return {
        ok: false,
        code: 'PROFILE_ALREADY_STOPPED',
        message: `当前${insuranceLabel}已是暂停状态，无需重复办理`,
      }
    }
    if (profile[statusField] !== 'active') {
      return {
        ok: false,
        code: 'PROFILE_NOT_ENROLLED',
        message: `当前档案没有在缴的${insuranceLabel}，无需办理停保`,
      }
    }
    return { ok: true }
  }
  if (jobType === 'flexible_hrss_stop') return check('flexible', 'pensionStatus', '养老保险')
  if (jobType === 'flexible_medical_stop') return check('flexible', 'medicalStatus', '医疗保险')
  if (jobType === 'resident_medical_stop') return check('resident', 'medicalStatus', '居民医疗保险')
  return { ok: true }
}

export function officialJobChannel(jobType: string): OfficialChannel {
  return OFFICIAL_JOB_CHANNEL[jobType] ?? 'tax'
}

export function isStopJobType(jobType: string): boolean {
  return STOP_JOB_TYPES.has(jobType)
}

/** 每份脚本都要能独立跑:先回到官方入口,确认已登录,再进具体模块 */
function portalPreamble(): OfficialStep[] {
  return [
    { type: 'goto', url: TAX_PORTAL_ENTRY },
    { type: 'waitFor', expression: "document.readyState === 'complete'", timeoutMs: 30000 },
    { type: 'assertText', expression: 'document.body.innerText', expect: '登录' },
  ]
}

/** 地方特色 → 社保业务,吉林站进社保模块的固定两步 */
function enterSocialBusiness(): OfficialStep[] {
  return [
    { type: 'clickText', text: '地方特色' },
    { type: 'waitFor', expression: "document.body.innerText.includes('社保业务')", timeoutMs: 30000 },
    { type: 'clickText', text: '社保业务' },
    { type: 'sleep', ms: 1200 },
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
    ...portalPreamble(),
    ...enterSocialBusiness(),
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
    ...enterSocialBusiness(),
    { type: 'clickText', text: '单位社保费扣款' },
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
    ...enterSocialBusiness(),
    { type: 'clickText', text: '税收完税证明' },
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
    ...enterSocialBusiness(),
    { type: 'clickText', text: '年度缴费工资申报' },
    { type: 'waitFor', expression: "document.body.innerText.includes('缴费工资')", timeoutMs: 30000 },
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
    ...enterSocialBusiness(),
    { type: 'clickText', text: '职工参保信息查询' },
    { type: 'waitFor', expression: "document.body.innerText.includes('参保')", timeoutMs: 30000 },
    summaryStep(),
  ]
}

/** 查询类:进入指定菜单、确认页面已切换,再取回页面摘要 */
function queryDraft(menu: string, anchor: string): OfficialStep[] {
  return [
    ...portalPreamble(),
    ...enterSocialBusiness(),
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
    ...enterSocialBusiness(),
    { type: 'clickText', text: '职工参保信息查询' },
    { type: 'waitFor', expression: "document.body.innerText.includes('参保')", timeoutMs: 30000 },
    summaryStep(),
  ]
}

/**
 * 停保回执里常见的官方编号字段:受理编号 / 受理号 / 业务流水号 / 业务编号 / 申请编号。
 * 取不到就按“没有办成”处理,绝不当成功。
 */
const STOP_REF_EXPRESSION =
  "(document.body.innerText.match(/(?:受理编号|受理号|业务流水号|业务编号|申请编号)[:：]?[\\s]*([A-Za-z0-9\\-]{6,})/) || [])[1] || ''"

function hrssPreamble(): OfficialStep[] {
  return [
    { type: 'goto', url: HRSS_PORTAL_ENTRY },
    { type: 'waitFor', expression: "document.readyState === 'complete'", timeoutMs: 30000 },
    { type: 'assertText', expression: 'document.body.innerText', expect: '单位' },
  ]
}

/**
 * 人社「单位职工停保登记」表单就绪判据(2026-12-27 按线上真实页面校准)。
 * iframe 里的 Vue 组件栈找到 b01006ServicePage，且 aab001 与参保单位信息 insureUnitInfo
 * 都已由官方接口回填后才继续填写。
 */
export const HRSS_FORM_READY_EXPRESSION =
  "(() => { const findPage = (root) => { const seen = new Set(); const walk = (v) => { if (!v || seen.has(v)) return null; seen.add(v); if (v.$options && v.$options.name === 'b01006ServicePage') return v; const kids = Array.isArray(v.$children) ? v.$children : []; for (const c of kids) { const hit = walk(c); if (hit) return hit; } return null; }; return walk(root); }; for (const d of __ihuiDocs) { try { const rootEl = d.querySelector('#app'); const vue = rootEl && rootEl.__vue__; const page = vue ? findPage(vue) : null; if (page) return Boolean(page.aab001) && Array.isArray(page.insureUnitInfo) && page.insureUnitInfo.length > 0; } catch (e) {} } return false; })()"

/** 吉林省社会保险公共服务平台 → 单位职工停保登记(养老、失业、工伤) */
function personnelStopDraft(): OfficialStep[] {
  return [
    ...hrssPreamble(),
    { type: 'click', selector: '.service_service' },
    {
      type: 'waitFor',
      expression: "__ihuiQueryAll('.ant-pagination-item').length >= 3",
      timeoutMs: 30000,
    },
    { type: 'click', selector: 'li.ant-pagination-item-3' },
    { type: 'waitForAnyText', texts: ['单位职工停保登记'], timeoutMs: 20000 },
    { type: 'clickInGroup', groupText: '单位职工停保登记', text: '在线办理' },
    { type: 'switchTab', urlPattern: 'sbytPortalPage', timeoutMs: 20000 },
    { type: 'waitForAnyText', texts: ['下一步'], timeoutMs: 30000 },
    {
      type: 'waitFor',
      expression:
        "(() => { const f = __ihuiQuery('iframe'); try { return Boolean(f && f.contentWindow && typeof f.contentWindow.pageInit === 'function'); } catch (e) { return false; } })()",
      timeoutMs: 20000,
    },
    { type: 'clickText', text: '下一步' },
    { type: 'waitFor', expression: HRSS_FORM_READY_EXPRESSION, timeoutMs: 30000 },
    { type: 'selectOptionalByLabel', label: '初始化数据区', value: '长春市市本级' },
    { type: 'typeByLabel', label: '检索条件', value: '${subjectIdCard}' },
    {
      type: 'waitFor',
      expression:
        "__ihuiQueryAll('input').some((el) => String(el.value || '').trim() === '${subjectName}')",
      timeoutMs: 30000,
    },
    {
      type: 'waitFor',
      expression:
        "__ihuiQueryAll('.ant-form-item').some((it) => ((it.querySelector('label') || {}).innerText || '').includes('停保原因') && !it.querySelector('.ant-select-disabled'))",
      timeoutMs: 15000,
    },
    { type: 'selectByLabel', label: '停保原因', value: '${officialStopReason}' },
    { type: 'selectByLabel', label: '停保日期', value: '${stopDate}' },
    // 官方表单有“备注”输入框(aae013)，停保原因选“用人单位辞退”等非本人意愿原因时必须把真实说明一起提交
    { type: 'typeOptionalByLabel', label: '备注', value: '${stopNote}' },
    { type: 'clickText', text: '添加' },
    {
      type: 'waitFor',
      expression: "__ihuiQueryAll('tr').some((tr) => (tr.innerText || '').includes('${officialStopReason}'))",
      timeoutMs: 20000,
    },
    { type: 'clickText', text: '材料上传' },
    { type: 'waitForAnyText', texts: ['材料是否必传'], timeoutMs: 15000 },
    { type: 'clickInGroup', groupText: '其他政策文件或情况说明', text: '上传' },
    { type: 'waitForAnyText', texts: ['选择文件'], timeoutMs: 15000 },
    { type: 'uploadFile', index: 0, value: '${material1}' },
    { type: 'waitForAnyText', texts: ['开始上传'], timeoutMs: 15000 },
    { type: 'clickText', text: '开始上传' },
    {
      type: 'waitFor',
      expression:
        "(() => { const btns = __ihuiQueryAll('button').filter((b) => __ihuiVisible(b) && /开始上传/.test(b.innerText || '')); return !btns.length || __ihuiText().includes('上传成功'); })()",
      timeoutMs: 30000,
    },
    { type: 'clickInGroup', groupText: '其他政策文件或情况说明', text: '确定' },
    {
      type: 'waitFor',
      expression:
        "__ihuiQueryAll('.ant-modal').filter((m) => __ihuiVisible(m) && /选择文件/.test(m.innerText || '')).length === 0",
      timeoutMs: 15000,
    },
    { type: 'sleep', ms: 500 },
    { type: 'clickInGroup', groupText: '材料上传', text: '确定' },
    {
      type: 'waitFor',
      expression: "__ihuiQueryAll('.ant-modal').filter((m) => __ihuiVisible(m)).length === 0",
      timeoutMs: 15000,
    },
    { type: 'sleep', ms: 500 },
    { type: 'clickText', text: '保存', commit: true },
    { type: 'waitForAnyText', texts: ['业务已提交'], timeoutMs: 60000 },
    { type: 'extract', name: 'officialRef', expression: STOP_REF_EXPRESSION, expect: '^[A-Za-z0-9-]{6,}$', optional: true },
    summaryStep(),
  ]
}

/** 医保单位网厅首页(单位经办人登录后直接进入;不经登录页,避免清掉当前会话) */
export const MEDICAL_UNIT_HALL_HOME =
  'https://wt.hs.ybj.jl.gov.cn:18443/hallUnit/#/Home'
/** 医保单位网厅待审核数据查询(提交成功后自动复核并留证) */
export const MEDICAL_UNIT_PENDING_QUERY =
  'https://wt.hs.ybj.jl.gov.cn:18443/hallUnit/#/check-pending-data'

/**
 * 医保单位网厅首页左侧菜单:若「职工暂停参保」已可见直接通过;否则展开「单位业务」。
 * waitFor 轮询会反复执行本表达式,所以不会因为菜单已展开再点一次把它收起。
 */
const MEDICAL_UNIT_MENU_READY_EXPRESSION =
  "(() => { const item = __ihuiQueryAll('.el-menu-item').find((el) => __ihuiVisible(el) && __ihuiClean(el.innerText || el.textContent || '') === '职工暂停参保'); if (item) return true; const title = __ihuiQueryAll('.el-submenu__title').find((el) => __ihuiVisible(el) && __ihuiClean(el.innerText || el.textContent || '') === '单位业务'); if (title) { const sub = title.closest('.el-submenu'); if (sub && !sub.classList.contains('is-opened')) { try { title.click(); } catch (e) {} } } return false; })()"

/** 两行必传材料都显示“已上传”才允许提交 */
const MEDICAL_MATERIALS_UPLOADED_EXPRESSION =
  "(() => { const rows = __ihuiQueryAll('tr,.el-table__row'); const need = ['有效身份证件复印件','职工医疗保险参保登记表']; return need.every((label) => rows.some((r) => __ihuiVisible(r) && __ihuiClean(r.innerText || r.textContent || '').includes(label) && __ihuiClean(r.innerText || r.textContent || '').includes('已上传'))); })()"

/**
 * 吉林省医疗保障信息平台网上服务大厅（单位网厅）→ 职工暂停参保。
 * 2026-12-27 按线上真实页面校准：
 *   单位网厅首页(#/Home) → 关闭「自主向税务部门申报缴费」等提示 → 展开「单位业务」→
 *   点「职工暂停参保」→ 关闭提示 → 按证件号码查询 → 行内「减员申报」→
 *   选择「暂停原因」并填写备注 → 两行材料分别点「上传」走系统文件选择器 →
 *   提交 → 确认「确定」→ 看到「处理成功！」后到待审核数据查询复核留证。
 */
function medicalStopDraft(): OfficialStep[] {
  return [
    { type: 'goto', url: MEDICAL_UNIT_HALL_HOME },
    { type: 'waitFor', expression: "document.readyState === 'complete'", timeoutMs: 30000 },
    { type: 'sleep', ms: 2000 },
    // 首页可能连续弹两个提示：自主向税务部门申报缴费、未及时缴纳医保费，逐个确定
    { type: 'clickAnyText', texts: ['确定'], optional: true },
    { type: 'sleep', ms: 900 },
    { type: 'clickAnyText', texts: ['确定'], optional: true },
    { type: 'sleep', ms: 900 },
    { type: 'clickAnyText', texts: ['确定'], optional: true },
    { type: 'waitFor', expression: MEDICAL_UNIT_MENU_READY_EXPRESSION, timeoutMs: 30000 },
    { type: 'clickAnyText', texts: ['职工暂停参保', '参保人员暂停缴费'] },
    { type: 'waitForAnyText', texts: ['证件号码', '参保人员减员申报信息查询', '暂停原因'], timeoutMs: 30000 },
    { type: 'sleep', ms: 1500 },
    // 进入业务页后再弹一次自主申报提示
    { type: 'clickAnyText', texts: ['确定'], optional: true },
    { type: 'sleep', ms: 800 },
    { type: 'clickAnyText', texts: ['确定'], optional: true },
    {
      type: 'waitFor',
      expression: "__ihuiQueryAll('input').some((el) => __ihuiVisible(el) && !el.disabled && !el.readOnly)",
      timeoutMs: 20000,
    },
    { type: 'typeByLabel', label: '证件号码', value: '${subjectIdCard}' },
    { type: 'clickAnyText', texts: ['查询'] },
    {
      type: 'waitFor',
      expression: "__ihuiText().includes('${subjectName}') && __ihuiText().includes('减员申报')",
      timeoutMs: 30000,
    },
    { type: 'clickAnyText', texts: ['减员申报'] },
    { type: 'waitForAnyText', texts: ['暂停原因', '人员信息', '材料上传'], timeoutMs: 30000 },
    { type: 'selectByLabel', label: '暂停原因', value: '${officialStopReason}' },
    { type: 'typeOptionalByLabel', label: '备注', value: '${stopNote}' },
    // 官方要求两行必传材料：有效身份证件复印件、《职工医疗保险参保登记表》；点上传按钮走系统文件选择器
    {
      type: 'uploadFile',
      label: '有效身份证件复印件',
      index: 0,
      value: '${medicalIdMaterial}',
      uploadMode: 'chooser',
    },
    {
      type: 'uploadFile',
      label: '职工医疗保险参保登记表',
      index: 1,
      value: '${medicalFormMaterial}',
      uploadMode: 'chooser',
    },
    {
      type: 'uploadFile',
      index: 2,
      value: '${material3}',
      uploadMode: 'chooser',
      optional: true,
    },
    { type: 'waitFor', expression: MEDICAL_MATERIALS_UPLOADED_EXPRESSION, timeoutMs: 30000 },
    { type: 'sleep', ms: 500 },
    { type: 'clickAnyText', texts: ['提交'], commit: true },
    { type: 'sleep', ms: 1200 },
    // 官方“操作提示：您当前正在进行数据变更操作,请确定是否继续？”确认框
    { type: 'clickAnyText', texts: ['确定'], commit: true },
    { type: 'waitForAnyText', texts: ['处理成功'], timeoutMs: 45000 },
    { type: 'sleep', ms: 600 },
    // 到官方待审核数据查询复核：页面出现本人待审核记录才算完成并作为办结凭证
    { type: 'goto', url: MEDICAL_UNIT_PENDING_QUERY },
    { type: 'waitFor', expression: "document.readyState === 'complete'", timeoutMs: 30000 },
    {
      type: 'waitFor',
      expression: "__ihuiText().includes('${subjectName}') && __ihuiText().includes('待审核')",
      timeoutMs: 30000,
    },
    {
      type: 'extract',
      name: 'summary',
      expression:
        "(() => { const row = __ihuiQueryAll('tr').find((tr) => __ihuiVisible(tr) && (tr.innerText || '').includes('${subjectName}') && (tr.innerText || '').includes('待审核')); return row ? (row.innerText || '').replace(/\\s+/g, ' ').trim().slice(0, 300) : ''; })()",
    },
    { type: 'extract', name: 'officialRef', expression: STOP_REF_EXPRESSION, expect: '^[A-Za-z0-9-]{6,}$', optional: true },
  ]
}

/** 吉林省社会保险公共服务平台 → 个人网厅 → 个体人员停保登记(灵活就业养老) */
function hrssPersonalStopDraft(): OfficialStep[] {
  return [
    { type: 'goto', url: HRSS_PERSONAL_PORTAL_ENTRY },
    { type: 'waitFor', expression: "document.readyState === 'complete'", timeoutMs: 30000 },
    { type: 'clickAnyText', texts: ['个人登录'], optional: true },
    { type: 'waitForAnyText', texts: ['个体人员停保登记', '社会保险'], timeoutMs: 30000 },
    { type: 'clickAnyText', texts: ['个体人员停保登记'] },
    { type: 'waitForAnyText', texts: ['停保原因', '停保日期'], timeoutMs: 30000 },
    { type: 'assertAnyText', texts: ['${subjectName}', '${subjectIdCard}'], timeoutMs: 15000 },
    // 官方表单为日期/原因选择器,不是自由输入;原因用下拉选择,日期支持原生日期框与只读选择器
    { type: 'selectByLabel', label: '原因', value: '${stopReason}' },
    { type: 'selectByLabel', label: '停保日期', value: '${stopDate}' },
    { type: 'typeOptionalByLabel', label: '备注', value: '${stopNote}' },
    // 官方“个体人员停保登记”页实际按钮为「保存」(小程序流程图实证),兼容“提交”
    { type: 'clickAnyText', texts: ['保存', '提交'], commit: true },
    { type: 'waitForAnyText', texts: ['成功', '受理', '已提交'], timeoutMs: 45000 },
    { type: 'extract', name: 'officialRef', expression: STOP_REF_EXPRESSION, expect: '^[A-Za-z0-9-]{6,}$', optional: true },
    summaryStep(),
  ]
}

/**
 * 吉林省社会保险公共服务平台 → 个人登录 → 失业保险金申领。
 * 官方 j01001ServicePage 会自动带出人员基本信息、失业登记信息、缴费月数和社保卡发放信息，
 * 用户只需阅读并勾选《失业保险金申领告知》，核对联系电话后保存提交；线上申领持有已激活金融账户社保卡时无需纸质材料。
 */
function unemploymentBenefitDraft(): OfficialStep[] {
  return [
    { type: 'goto', url: HRSS_PERSONAL_PORTAL_ENTRY },
    { type: 'waitFor', expression: "document.readyState === 'complete'", timeoutMs: 30000 },
    { type: 'clickAnyText', texts: ['个人登录'], optional: true },
    // 首页 → 个人服务，再在服务搜索框检索官方事项；57 项服务分页展示，不能只在首页找标题
    { type: 'clickAnyText', texts: ['个人服务'] },
    { type: 'waitForAnyText', texts: ['搜索你想了解的服务', '在线办理', '个人服务'], timeoutMs: 30000 },
    { type: 'typeByLabel', label: '搜索你想了解的服务', value: '失业保险金申领' },
    { type: 'click', selector: '.searchIcon' },
    { type: 'waitForAnyText', texts: ['失业保险金申领（网上）', '失业保险金申领'], timeoutMs: 25000 },
    { type: 'clickAnyText', texts: ['失业保险金申领'] },
    { type: 'waitForAnyText', texts: ['在线办理'], timeoutMs: 20000 },
    { type: 'clickAnyText', texts: ['在线办理'], optional: true },
    { type: 'switchTab', urlPattern: 'sbytPortalPage', timeoutMs: 20000 },
    { type: 'waitForAnyText', texts: ['失业保险金申领告知', '失业保险金申领'], timeoutMs: 30000 },
    // 官方强制阅读告知：必须勾选后才能点击确认进入申报表单
    { type: 'clickText', text: '我已人身阅读并理解以上内容，同意并接受以上条款' },
    { type: 'sleep', ms: 300 },
    { type: 'clickAnyText', texts: ['确认'] },
    // 告知弹窗关闭后仍在“经办须知”步骤，必须点“下一步”才会进入申报表单并触发官方资格校验
    { type: 'waitForAnyText', texts: ['下一步', '基本信息', '停保年月'], timeoutMs: 15000 },
    { type: 'clickAnyText', texts: ['下一步'] },
    // 官方校验不通过时会弹出「提示信息：该人员失业保险不是停保状态…」；执行前已由服务端官方资格预检先行拦截
    { type: 'waitForAnyText', texts: ['基本信息', '停保年月', '发放方式', '提示信息'], timeoutMs: 30000 },
    {
      type: 'waitFor',
      expression:
        "(() => { const btns = __ihuiQueryAll('button').filter((b) => __ihuiVisible(b) && /保存/.test((b.innerText || '').trim())); return btns.length > 0 && btns.some((b) => !b.disabled); })()",
      timeoutMs: 30000,
    },
    // 只读字段由官方自动带出；联系电话如为空，官方会按人员基本信息自动带出/校验。
    { type: 'clickAnyText', texts: ['保存'], commit: true },
    { type: 'waitForAnyText', texts: ['业务已提交', '申请成功', '受理成功', '提交成功'], timeoutMs: 60000 },
    { type: 'extract', name: 'officialRef', expression: STOP_REF_EXPRESSION, expect: '^[A-Za-z0-9-]{6,}$', optional: true },
    summaryStep(),
  ]
}

/** 失业待遇类个人服务通用步骤：打开对应官方事项 → 如出现告知则勾选确认 → 核对官方带出信息 → 保存/提交 */
function unemploymentServiceDraft(serviceTitle: string): OfficialStep[] {
  return [
    { type: 'goto', url: HRSS_PERSONAL_PORTAL_ENTRY },
    { type: 'waitFor', expression: "document.readyState === 'complete'", timeoutMs: 30000 },
    { type: 'clickAnyText', texts: ['个人登录'], optional: true },
    // 个人服务列表分页展示；先进入个人服务再用搜索框检索官方事项名称
    { type: 'clickAnyText', texts: ['个人服务'] },
    { type: 'waitForAnyText', texts: ['搜索你想了解的服务', '在线办理', '个人服务'], timeoutMs: 30000 },
    { type: 'typeByLabel', label: '搜索你想了解的服务', value: serviceTitle },
    { type: 'click', selector: '.searchIcon' },
    { type: 'waitForAnyText', texts: [serviceTitle, '在线办理'], timeoutMs: 25000 },
    { type: 'clickAnyText', texts: [serviceTitle] },
    { type: 'waitForAnyText', texts: ['在线办理'], timeoutMs: 20000 },
    { type: 'clickAnyText', texts: ['在线办理'], optional: true },
    { type: 'switchTab', urlPattern: 'sbytPortalPage', timeoutMs: 20000 },
    { type: 'waitForAnyText', texts: [serviceTitle, '基本信息', '核对', '保存', '提交'], timeoutMs: 30000 },
    {
      type: 'clickAnyText',
      texts: ['我已人身阅读并理解以上内容，同意并接受以上条款', '我已阅读并同意', '我已阅读并理解以上内容'],
      optional: true,
    },
    { type: 'clickAnyText', texts: ['确认', '我知道了'], optional: true },
    // 与人社其他个人事项一致：告知确认后可能仍停在“经办须知”步骤，需要再点一次“下一步”才进入申报表单
    { type: 'waitForAnyText', texts: ['下一步', serviceTitle, '基本信息', '核对', '保存', '提交'], timeoutMs: 15000 },
    { type: 'clickAnyText', texts: ['下一步'], optional: true },
    {
      type: 'waitFor',
      expression:
        "(() => { const btns = __ihuiQueryAll('button').filter((b) => __ihuiVisible(b) && /(保存|提交|申请|办理)/.test((b.innerText || '').trim())); return btns.length > 0 && btns.some((b) => !b.disabled); })()",
      timeoutMs: 30000,
    },
    { type: 'clickAnyText', texts: ['保存', '提交', '提交申请'], commit: true },
    { type: 'waitForAnyText', texts: ['业务已提交', '申请成功', '受理成功', '提交成功', '已提交'], timeoutMs: 60000 },
    { type: 'extract', name: 'officialRef', expression: STOP_REF_EXPRESSION, expect: '^[A-Za-z0-9-]{6,}$', optional: true },
    summaryStep(),
  ]
}

function medicalPersonalPreamble(): OfficialStep[] {
  return [
    { type: 'goto', url: MEDICAL_PERSONAL_PORTAL_ENTRY },
    { type: 'waitFor', expression: "document.readyState === 'complete'", timeoutMs: 30000 },
    { type: 'assertText', expression: 'document.body.innerText', expect: '个人' },
  ]
}

/** 医保个人网厅 → 我要办 → 灵活就业人员暂停缴费(勾选需要暂停的参保信息 → 提交申请) */
function flexibleMedicalStopDraft(): OfficialStep[] {
  return [
    ...medicalPersonalPreamble(),
    {
      type: 'clickAnyText',
      texts: ['灵活就业人员暂停缴费', '灵活就业人员暂停参保'],
    },
    {
      type: 'waitForAnyText',
      texts: ['${subjectName}', '${subjectIdCard}', '暂停原因', '参保信息'],
      timeoutMs: 30000,
    },
    { type: 'checkRowByText', text: '${subjectName}', optional: true },
    { type: 'selectOptionalByLabel', label: '原因', value: '${stopReason}' },
    { type: 'typeOptionalByLabel', label: '备注', value: '${stopNote}' },
    { type: 'clickAnyText', texts: ['提交申请', '提交', '保存'], commit: true },
    { type: 'waitForAnyText', texts: ['成功', '受理', '已提交'], timeoutMs: 45000 },
    { type: 'extract', name: 'officialRef', expression: STOP_REF_EXPRESSION, expect: '^[A-Za-z0-9-]{6,}$', optional: true },
    summaryStep(),
  ]
}

/** 医保个人网厅 → 我要办 → 城乡居民停保登记(参保状态变更暂停参保) */
function residentMedicalStopDraft(): OfficialStep[] {
  return [
    ...medicalPersonalPreamble(),
    {
      type: 'clickAnyText',
      texts: ['城乡居民停保登记', '城乡居民参保状态变更（暂停参保）', '城乡居民暂停参保'],
    },
    {
      type: 'waitForAnyText',
      texts: ['${subjectName}', '${subjectIdCard}', '停保原因', '暂停原因'],
      timeoutMs: 30000,
    },
    { type: 'checkRowByText', text: '${subjectName}', optional: true },
    { type: 'selectByLabel', label: '原因', value: '${stopReason}' },
    { type: 'typeOptionalByLabel', label: '备注', value: '${stopNote}' },
    // 居民停保按官方要求上传有效身份证件/参保登记表等材料;用户上传几个就按顺序挂几个
    { type: 'uploadFile', index: 0, value: '${material1}', optional: true },
    { type: 'uploadFile', index: 1, value: '${material2}', optional: true },
    { type: 'uploadFile', index: 2, value: '${material3}', optional: true },
    { type: 'clickAnyText', texts: ['提交', '提交申请', '保存'], commit: true },
    { type: 'waitForAnyText', texts: ['成功', '受理', '已提交'], timeoutMs: 45000 },
    { type: 'extract', name: 'officialRef', expression: STOP_REF_EXPRESSION, expect: '^[A-Za-z0-9-]{6,}$', optional: true },
    summaryStep(),
  ]
}

function assessmentDraft(): OfficialStep[] {
  return [
    ...portalPreamble(),
    ...enterSocialBusiness(),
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
    ...enterSocialBusiness(),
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
      note: '吉林站：地方特色 → 社保业务 → 单位社会保险费申报。初稿，需在真实页面校准后启用。',
    }
  }
  if (jobType === 'payment') {
    return {
      steps: paymentDraft(),
      note: '吉林站：地方特色 → 社保业务 → 单位社保费扣款。走企业三方协议扣款，需确认协议有效、账户余额充足，校准后启用。',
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
      note: '吉林站：地方特色 → 社保业务 → 年度缴费工资申报。同页可切换年度缴费工资调整，校准后启用。',
    }
  }
  if (jobType === 'personnel') {
    return {
      steps: personnelDraft(),
      note: '增减员在人社、医保渠道办理，税务端只体现参保结果，因此本脚本只读职工参保信息；名单在本系统职工档案里维护。',
    }
  }
  if (jobType === 'personnel_stop') {
    return {
      steps: personnelStopDraft(),
      note: '人社渠道：吉林省社会保险公共服务平台 → 法人服务（第 3 页）→ 单位职工停保登记 → 在线办理。按身份证检索自动带出人员 → 选择停保原因和停保日期 → 添加 → 材料上传（其他政策文件或情况说明）→ 保存提交。',
    }
  }
  if (jobType === 'medical_stop') {
    return {
      steps: medicalStopDraft(),
      note: '医保渠道（单位经办人）：用单位经办人账号登录医保单位网厅后，直接进入单位业务首页（#/Home）→ 关闭自主申报/欠费提示 → 展开「单位业务」→「职工暂停参保」→ 按证件号码查询 → 行内「减员申报」→ 选暂停原因、填备注 → 两行必传材料分别点「上传」选择文件 → 提交并确认 → 页面出现「处理成功！」后自动到「待审核数据查询」复核留证。先预检校准再执行。',
    }
  }
  if (jobType === 'flexible_hrss_stop') {
    return {
      steps: hrssPersonalStopDraft(),
      note: '人社渠道（个人）：吉林省社会保险公共服务平台 → 个人登录（“吉事办”扫码）→ 个体人员停保登记 → 核对本人信息 → 选择停保原因和停保日期 → 保存。官方页面按钮为「保存」，支持原因/日期选择器；先预检校准再执行。',
    }
  }
  if (jobType === 'flexible_medical_stop') {
    return {
      steps: flexibleMedicalStopDraft(),
      note: '医保渠道（个人）：吉林省医疗保障信息平台网上服务大厅个人网厅 → 我要办 → 灵活就业人员暂停缴费 → 勾选本人参保信息 → 提交申请。用“国家医保服务平台”APP 扫码登录个人账号；有欠费时需先缴清欠费或按官方流程撤销欠费数据。先预检校准再执行。',
    }
  }
  if (jobType === 'resident_medical_stop') {
    return {
      steps: residentMedicalStopDraft(),
      note: '医保渠道（个人）：吉林省医疗保障信息平台网上服务大厅个人网厅 → 我要办 → 城乡居民停保登记。用“国家医保服务平台”APP 扫码登录个人账号；暂停原因可选“其他原因中断缴费”，备注按官方答复填写“转参加灵活就业职工保险”；按页面要求上传身份证件/参保登记表等材料后提交。先预检校准再执行。',
    }
  }
  if (jobType === 'unemployment_benefit') {
    return {
      steps: unemploymentBenefitDraft(),
      note: '人社渠道（个人）：吉林省社会保险公共服务平台 → 个人登录（“吉事办”扫码）→ 失业保险金申领 → 阅读并勾选《失业保险金申领告知》→ 核对官方自动带出的基本信息、失业登记信息、缴费月数、社保卡发放信息 → 保存提交。线上申领持有已激活金融账户社保卡时无需纸质材料；需先完成失业登记并有求职要求，审核结果以社保经办机构为准。先预检校准再执行。',
    }
  }
  const unemploymentTitle = UNEMPLOYMENT_SERVICE_TITLES[jobType]
  if (unemploymentTitle) {
    return {
      steps: unemploymentServiceDraft(unemploymentTitle),
      note: `人社渠道（个人）：吉林省社会保险公共服务平台 → 个人登录（“吉事办”扫码）→ ${unemploymentTitle} → 核对官方带出信息并按页面要求填写/上传 → 保存提交。属个人实名业务，提交前必须由用户核对确认；如页面要求补充材料或填报特定信息，按官方预检校准结果执行。`,
    }
  }
  if (jobType === 'personnel_change') {
    return {
      steps: personnelChangeDraft(),
      note: '信息变更同样在人社、医保渠道办理；税务端只读参保信息核对结果，不在这里提交变更。',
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
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠