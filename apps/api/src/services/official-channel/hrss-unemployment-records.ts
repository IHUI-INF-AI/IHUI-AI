// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import {
  invokeHrssServerApi,
  type HrssServerApiResult,
} from './hrss-server-client.js'
import {
  loadLatestOfficialSessionPayload,
  type OfficialSessionPayload,
} from './official-session-vault.js'

/** 吉林省社会保险公共服务平台·个人失业待遇查询官方事项（2026-12-28 官网 getUrl/getH5Url 实测） */
const UNEMPLOYMENT_BENEFIT_QUERY = {
  handleItemCode: 'zero-12877zero-12877-1289211467',
  modelId: 'ad68458a96a04a6fab9651984292a6000000',
}
const UNEMPLOYMENT_PAYMENT_QUERY = {
  handleItemCode: 'zero-12877zero-12877-1289311470',
  modelId: 'd4426cd9d80946f58c69eff39f961b000000',
}

export interface HrssUnemploymentTreatmentSummary {
  startMonth: string
  endMonth: string
  amount: number | null
}

export interface HrssUnemploymentPaymentSummary {
  month: string
  amount: number | null
  paidAt: string | null
  bankAccountMasked: string | null
  accountName: string | null
}

export interface HrssUnemploymentRecordsResult {
  ok: boolean
  code: string
  message: string
  subjectName?: string
  benefitPeriod: { startMonth: string; endMonth: string } | null
  treatments: HrssUnemploymentTreatmentSummary[]
  payments: HrssUnemploymentPaymentSummary[]
  totalPayments: number
  totalAmount: number
  latestPayment: HrssUnemploymentPaymentSummary | null
  receiving: boolean
  checkedAt: string
}

function unwrapData(res: HrssServerApiResult | null | undefined): any {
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

function ym(value: unknown): string {
  const text = String(value ?? '').trim()
  if (/^\d{6}$/.test(text)) return `${text.slice(0, 4)}-${text.slice(4, 6)}`
  if (/^\d{4}-\d{2}$/.test(text)) return text
  return text
}

function money(value: unknown): number | null {
  const n = Number(String(value ?? '').replace(/,/g, ''))
  return Number.isFinite(n) ? n : null
}

function formatTimestamp(value: unknown): string | null {
  const text = String(value ?? '').trim()
  if (!text) return null
  const m = /^(\d{4})(\d{2})(\d{2})(\d{2})(\d{2})/.exec(text)
  return m ? `${m[1]}-${m[2]}-${m[3]} ${m[4]}:${m[5]}` : text
}

async function queryFlow(
  payload: OfficialSessionPayload,
  item: { handleItemCode: string; modelId: string },
): Promise<Record<string, unknown> | null> {
  const res = await invokeHrssServerApi(payload, '/api/page/getH5Url.do', {
    handleItemCode: item.handleItemCode,
    path: 'cxdyPortalPage',
    modelid: item.modelId,
  })
  const url = String((res?.body as any)?.resultData?.url ?? '')
  const marker = 'flowData='
  const index = url.indexOf(marker)
  if (index < 0) return null
  try {
    return JSON.parse(decodeURIComponent(url.slice(index + marker.length)))
  } catch {
    return null
  }
}

async function businessQuery(
  payload: OfficialSessionPayload,
  kind: 'getData' | 'getDataDes',
  adapter: string,
  serviceName: string,
  businessParam: Record<string, unknown>,
  flow: Record<string, unknown>,
): Promise<HrssServerApiResult | null> {
  return invokeHrssServerApi(payload, `/api/businessCommon/${kind}/${adapter}.do`, {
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

/**
 * 查询本人官方失业待遇档案（只读，不修改任何业务数据）。
 * 对应官方个人服务「个人失业待遇信息查询」与「个人失业待遇支付信息查询」：
 *   1) 查询人员参保信息，取失业保险参保关系 aab359；
 *   2) 查询待遇基本信息（起止年月）与待遇核定明细；
 *   3) 查询待遇发放/支付明细（月份、金额、到账时间、发放账户）。
 */
export async function fetchHrssUnemploymentRecords(): Promise<HrssUnemploymentRecordsResult> {
  const checkedAt = new Date().toISOString()
  const base: HrssUnemploymentRecordsResult = {
    ok: false,
    code: 'UNKNOWN',
    message: '未查询到失业待遇记录',
    benefitPeriod: null,
    treatments: [],
    payments: [],
    totalPayments: 0,
    totalAmount: 0,
    latestPayment: null,
    receiving: false,
    checkedAt,
  }
  const payload = await loadLatestOfficialSessionPayload('hrss').catch(() => null)
  if (!payload) {
    return { ...base, code: 'SESSION_MISSING', message: '号池没有人社会话，请先登录个人网厅' }
  }
  const userRes = await invokeHrssServerApi(payload, '/api/user/getUserInfo.do', {})
  const userData = unwrapData(userRes)
  const currentUser = userData?.currentUser ?? userData
  if (!userRes?.ok || !currentUser) {
    return {
      ...base,
      code: 'SESSION_EXPIRED',
      message: userRes?.message || '人社个人登录态已失效，请重新登录个人网厅',
    }
  }
  if (currentUser.userType !== 'UT01') {
    return {
      ...base,
      code: 'PERSONAL_LOGIN_REQUIRED',
      message: '当前有效人社会话不是个人实名登录，查询失业待遇记录需要个人登录',
    }
  }
  const bind = currentUser.insuranceBind ?? userData?.insuranceBind ?? {}
  const natural = currentUser.naturalBo ?? {}
  const logInfo = {
    aac001: String(bind.aac001 ?? natural.aac001 ?? '').trim(),
    aac002: String(bind.aac002 ?? natural.certNo ?? '').trim(),
    aac003: String(bind.aac003 ?? natural.name ?? '').trim(),
  }
  if (!logInfo.aac001 || !logInfo.aac002) {
    return {
      ...base,
      code: 'PERSON_BIND_MISSING',
      message: '个人登录态缺少参保人员绑定信息，请确认以本人个人身份登录',
      subjectName: logInfo.aac003 || undefined,
    }
  }

  const benefitFlow = await queryFlow(payload, UNEMPLOYMENT_BENEFIT_QUERY)
  const paymentFlow = await queryFlow(payload, UNEMPLOYMENT_PAYMENT_QUERY)
  if (!benefitFlow) {
    return {
      ...base,
      code: 'FLOW_UNAVAILABLE',
      message: '未获取到失业待遇查询官方流程参数，请稍后重试',
      subjectName: logInfo.aac003 || undefined,
    }
  }

  const insuredRes = await businessQuery(
    payload,
    'getDataDes',
    'getPersonInsuredInfoToSimple',
    'getPersonInsuredInfoToSimple',
    logInfo,
    benefitFlow,
  )
  const insuredRows = unwrapData(insuredRes)?.resultData
  const unemploymentInsured = Array.isArray(insuredRows)
    ? insuredRows.find((row: any) => String(row?.aae140 ?? '') === '210')
    : null
  if (!unemploymentInsured) {
    return {
      ...base,
      code: 'UNEMPLOYMENT_INSURANCE_MISSING',
      message: '未查询到失业保险参保信息',
      subjectName: logInfo.aac003 || undefined,
    }
  }
  const aab359 = String(unemploymentInsured.aab359 ?? '').trim()

  const treatmentBaseRes = await businessQuery(
    payload,
    'getDataDes',
    'queryUnemployInfo',
    'CSITQ2042Adapter',
    { ...logInfo, aae140: '210', aab359 },
    benefitFlow,
  )
  const treatmentBase = unwrapData(treatmentBaseRes)
  const ac60 = treatmentBase?.ac60 && typeof treatmentBase.ac60 === 'object' ? treatmentBase.ac60 : null
  if (!treatmentBaseRes?.ok) {
    const raw = String(treatmentBaseRes?.message ?? '').replace(/^提示信息[:：]\s*/, '').trim()
    if (raw.includes('不是失业待遇享受人员')) {
      return {
        ...base,
        ok: true,
        code: 'NO_BENEFIT_RECORD',
        message: '当前没有官方失业待遇记录（如已申领，审核通过后会显示）',
        subjectName: logInfo.aac003 || undefined,
      }
    }
  }
  if (!ac60) {
    return {
      ...base,
      ok: true,
      code: 'NO_BENEFIT_RECORD',
      message: '当前没有官方失业待遇记录（如已申领，审核通过后会显示）',
      subjectName: logInfo.aac003 || undefined,
    }
  }

  const treatments: HrssUnemploymentTreatmentSummary[] = []
  const detailRes = await businessQuery(
    payload,
    'getData',
    'queryUnemployInfo',
    'CSITQ2017Adapter',
    { aaz257: ac60.aaz257, aaz713: ac60.aaz713, ...logInfo, aae140: '210', aab359 },
    benefitFlow,
  )
  const detailRows = unwrapData(detailRes)?.treatments
  if (Array.isArray(detailRows)) {
    for (const row of detailRows) {
      if (!row || typeof row !== 'object') continue
      treatments.push({
        startMonth: ym((row as any).aae041),
        endMonth: ym((row as any).aae042),
        amount: money((row as any).aae019),
      })
    }
  }

  const payments: HrssUnemploymentPaymentSummary[] = []
  let totalPayments = 0
  if (paymentFlow) {
    const pageParam = { start: 0, limit: 50, pageNo: 0, count: 50 }
    const payRes = await businessQuery(
      payload,
      'getData',
      'queryUnemployInfo',
      'CSITQ2137Adapter',
      {
        ...pageParam,
        ...logInfo,
        serviceName: 'CSITQ2137Adapter',
        apiCode: 'queryUnemployInfo',
        dsc: '1',
        queryType: '2',
        aae140: '210',
        aab359,
        pageParam: { pageNumber: 0, pageSize: 50 },
      },
      paymentFlow,
    )
    const payData = unwrapData(payRes)?.resultData
    const list = Array.isArray(payData?.list) ? payData.list : []
    totalPayments = Number(payData?.total ?? list.length) || list.length
    for (const row of list) {
      if (!row || typeof row !== 'object') continue
      payments.push({
        month: ym((row as any).aae002),
        amount: money((row as any).aae019),
        paidAt: formatTimestamp(row.aae036),
        bankAccountMasked: row.aae010 ? String(row.aae010) : null,
        accountName: row.aae009 ? String(row.aae009) : null,
      })
    }
  }

  const totalAmount = payments.reduce((sum, item) => sum + (item.amount ?? 0), 0)
  const latestPayment = payments[0] ?? null
  const benefitPeriod = { startMonth: ym(ac60.aae041), endMonth: ym(ac60.aae814) }
  const currentMonth = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Shanghai',
    year: 'numeric',
    month: '2-digit',
  })
    .format(new Date())
    .slice(0, 7)
  const receiving = Boolean(benefitPeriod.endMonth && benefitPeriod.endMonth >= currentMonth)
  return {
    ...base,
    ok: true,
    code: 'HAS_RECORD',
    message: `已查询到官方失业待遇记录：待遇期 ${benefitPeriod.startMonth} 至 ${benefitPeriod.endMonth}，发放记录 ${totalPayments} 笔${
      payments.length > 0 ? `，累计 ${totalAmount.toFixed(2)} 元` : ''
    }`,
    subjectName: logInfo.aac003 || undefined,
    benefitPeriod,
    treatments,
    payments,
    totalPayments,
    totalAmount,
    latestPayment,
    receiving,
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
