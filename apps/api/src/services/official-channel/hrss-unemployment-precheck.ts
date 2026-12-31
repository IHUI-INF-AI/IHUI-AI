// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import {
  invokeHrssServerApi,
  type HrssServerApiResult,
} from './hrss-server-client.js'
import {
  loadLatestPersonalHrssPayload,
  type OfficialSessionPayload,
} from './official-session-vault.js'

/** 吉林省社会保险公共服务平台·失业保险金申领（网上）官方事项元数据（2026-12-27 官网 getService 实测） */
const UNEMPLOYMENT_BENEFIT_SERVICE = {
  handleItemCode: 'zero-12308zero-12308-1237614360',
  pathid: '16b70961963d4498a17ea7ff1b692a000000',
  modelid: '16b70961963d4498a17ea7ff1b692a000000',
  title: '失业保险金申领',
}

function unwrapResultData(res: HrssServerApiResult | null | undefined): any {
  const rd: any = (res?.body as any)?.resultData
  let data = rd?.data
  if (typeof data === 'string') {
    try {
      data = JSON.parse(data)
    } catch {}
  }
  if (data && typeof data === 'object' && typeof data.resultData === 'string') {
    try {
      data.resultData = JSON.parse(data.resultData)
    } catch {}
  }
  return data
}

async function businessQuery(
  payload: OfficialSessionPayload,
  adapter: string,
  serviceName: string,
  businessParam: Record<string, unknown>,
  flow: Record<string, unknown>,
): Promise<HrssServerApiResult | null> {
  return invokeHrssServerApi(payload, `/api/businessCommon/getData/${adapter}.do`, {
    apiVersion: 'v1.0.0',
    bae012: '02',
    context: JSON.stringify({
      businessParam,
      serviceName,
      method: 'query',
      customParamStr: flow,
    }),
  })
}

export interface HrssUnemploymentBenefitPrecheck {
  ok: boolean
  eligible: boolean | null
  code: string
  message: string
  /** 官方核定资格接口因“当前不是停保状态”拒绝（等待单位停保审核） */
  notStopped?: boolean
  subjectName?: string
  serviceName: string
  checkedAt: string
}

/**
 * 失业保险金申领官方资格预检（只读，不提交任何申请）。
 * 用号池里的个人实名登录态（UT01）调用吉林省社会保险公共服务平台官方查询适配器：
 *   1) 校验个人身份与参保绑定；
 *   2) 获取失业金申领流程参数（getH5Url）；
 *   3) 查询人员基本信息、失业保险参保信息；
 *   4) 查询失业待遇核定资格（非停保状态会被官方拦截）。
 */
export async function precheckHrssUnemploymentBenefit(): Promise<HrssUnemploymentBenefitPrecheck> {
  const checkedAt = new Date().toISOString()
  const base = {
    serviceName: UNEMPLOYMENT_BENEFIT_SERVICE.title,
    checkedAt,
  }
  const payload = await loadLatestPersonalHrssPayload().catch(() => null)
  if (!payload) {
    return { ...base, ok: false, eligible: null, code: 'SESSION_MISSING', message: '号池没有人社会话，请先登录个人网厅' }
  }
  const userRes = await invokeHrssServerApi(payload, '/api/user/getUserInfo.do', {})
  const userData = unwrapResultData(userRes)
  const currentUser = userData?.currentUser ?? userData
  if (!userRes?.ok || !currentUser) {
    return {
      ...base,
      ok: false,
      eligible: null,
      code: 'SESSION_EXPIRED',
      message: userRes?.message || '人社个人登录态已失效，请重新登录个人网厅',
    }
  }
  if (currentUser.userType !== 'UT01') {
    return {
      ...base,
      ok: false,
      eligible: null,
      code: 'PERSONAL_LOGIN_REQUIRED',
      message: '当前有效人社会话不是个人实名登录，失业保险金申领需要个人登录（吉事办扫码）',
    }
  }
  const bind = currentUser.insuranceBind ?? userData?.insuranceBind ?? {}
  const aac001 = String(bind.aac001 ?? currentUser.naturalBo?.aac001 ?? '').trim()
  const aac002 = String(bind.aac002 ?? currentUser.naturalBo?.certNo ?? '').trim()
  const aac003 = String(bind.aac003 ?? currentUser.naturalBo?.aac003 ?? '').trim()
  if (!aac001 || !aac002) {
    return {
      ...base,
      ok: false,
      eligible: null,
      code: 'PERSON_BIND_MISSING',
      message: '个人登录态缺少参保人员绑定信息，请确认以本人个人身份登录',
    }
  }

  const urlRes = await invokeHrssServerApi(payload, '/api/page/getH5Url.do', {
    handleItemCode: UNEMPLOYMENT_BENEFIT_SERVICE.handleItemCode,
    path: 'sbytPortalPage',
    modelid: UNEMPLOYMENT_BENEFIT_SERVICE.modelid,
  })
  const rawUrl = String((urlRes?.body as any)?.resultData?.url ?? '')
  let flow: Record<string, unknown> | null = null
  try {
    const marker = 'flowData='
    const index = rawUrl.indexOf(marker)
    if (index >= 0) flow = JSON.parse(decodeURIComponent(rawUrl.slice(index + marker.length)))
  } catch {}
  if (!urlRes?.ok || !flow) {
    return {
      ...base,
      ok: false,
      eligible: null,
      code: 'FLOW_UNAVAILABLE',
      message: urlRes?.message || '未获取到失业保险金申领官方流程参数，请稍后重试',
      subjectName: aac003 || undefined,
    }
  }

  const basicRes = await businessQuery(
    payload,
    'queryPersonBasicInfoFromWebCX7',
    'queryPersonBasicInfoFromWebCX7',
    { aac001, aac002 },
    flow,
  )
  if (!basicRes?.ok) {
    return {
      ...base,
      ok: false,
      eligible: null,
      code: 'PERSON_BASIC_FAILED',
      message: basicRes?.message || '未获取到个人基本信息',
      subjectName: aac003 || undefined,
    }
  }

  const insuredRes = await businessQuery(
    payload,
    'getPersonInsuredInfoFromWeb2',
    'getPersonInsuredInfoFromWeb2',
    { aac001, aac002, aae140: '210' },
    flow,
  )
  const insuredData = unwrapResultData(insuredRes)
  const insuredRows = Array.isArray(insuredData?.resultData)
    ? insuredData.resultData
    : Array.isArray(insuredData?.data)
      ? insuredData.data
      : Array.isArray(insuredData)
        ? insuredData
        : []
  const unemploymentInsured = insuredRows.find((row: any) => String(row?.aae140 ?? '') === '210')
  if (!insuredRes?.ok || !unemploymentInsured) {
    return {
      ...base,
      ok: false,
      eligible: null,
      code: 'UNEMPLOYMENT_INSURANCE_MISSING',
      message: insuredRes?.message || '未查询到失业保险参保信息',
      subjectName: aac003 || undefined,
    }
  }

  const treatmentRes = await businessQuery(
    payload,
    'netHallTreatmentQueryFacade',
    'CSITCJ001WebAdapter',
    { aac001: String(aac001), aae140: '210', bic844: '03' },
    flow,
  )
  if (!treatmentRes?.ok) {
    const raw = String(treatmentRes?.message || '')
    const cleaned = raw.replace(/^提示信息[:：]\s*/, '').trim()
    return {
      ...base,
      ok: true,
      eligible: false,
      code: 'NOT_ELIGIBLE',
      message: cleaned || '当前不符合失业保险金申领条件',
      notStopped: cleaned.includes('不是停保状态'),
      subjectName: aac003 || undefined,
    }
  }
  return {
    ...base,
    ok: true,
    eligible: true,
    code: 'ELIGIBLE',
    message: '官方资格预检通过，可办理失业保险金申领',
    subjectName: aac003 || undefined,
    // 具体待遇月数/金额以官方页面自动带出为准，这里不擅自解读
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
