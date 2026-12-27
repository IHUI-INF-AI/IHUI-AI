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

export interface HrssPersonalCaseSummary {
  serialNo: string
  itemName: string
  startedAt: string | null
  status: 'completed' | 'processing'
  statusLabel: string
}

export interface HrssPersonalCaseHistoryResult {
  ok: boolean
  code: string
  message: string
  subjectName?: string
  keyword: string
  cases: HrssPersonalCaseSummary[]
  total: number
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
  return data
}

/**
 * 查询本人人社个人网厅官方办件进度（只读）。
 * 对应官方“用户中心 → 我的办件”（apiCode CSE-F-002-WT）：
 *   - 个人实名账号（UT01）按证书号查询；
 *   - 返回业务流水号、办件名称、开始时间，以及官方流程节点是否已结束。
 * 官方列表流程序列号可直接用于核对提交结果，不修改任何官方数据。
 */
export async function fetchHrssPersonalCaseHistory(
  keyword = '失业',
): Promise<HrssPersonalCaseHistoryResult> {
  const checkedAt = new Date().toISOString()
  const trimmedKeyword = keyword.trim()
  const base: HrssPersonalCaseHistoryResult = {
    ok: false,
    code: 'UNKNOWN',
    message: '未查询到个人办件记录',
    keyword: trimmedKeyword,
    cases: [],
    total: 0,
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
      message: '当前有效人社会话不是个人实名登录，查询办件进度需要个人登录',
    }
  }
  const certNo = String(currentUser.naturalBo?.certNo ?? '').trim()
  const name = String(currentUser.naturalBo?.name ?? '').trim()
  if (!certNo) {
    return {
      ...base,
      code: 'PERSON_BIND_MISSING',
      message: '个人登录态缺少身份信息，请确认以本人个人身份登录',
      subjectName: name || undefined,
    }
  }
  const res = await invokeHrssServerApi(payload, '/api/businessCommon/getValidateData.do', {
    aae016: '',
    bae010: '',
    aaz101: certNo,
    aaa028: '20',
    clerkCertNo: certNo,
    handleItemName: trimmedKeyword,
    page: 1,
    size: 30,
    apiCode: 'CSE-F-002-WT',
  })
  if (!res?.ok) {
    return {
      ...base,
      code: 'HISTORY_QUERY_FAILED',
      message: res?.message || '查询个人办件进度失败，请稍后重试',
      subjectName: name || undefined,
    }
  }
  const data = unwrapData(res)?.data ?? unwrapData(res)
  const rows = Array.isArray(data?.records) ? data.records : []
  const cases: HrssPersonalCaseSummary[] = []
  for (const row of rows) {
    if (!row || typeof row !== 'object') continue
    const logs = Array.isArray((row as any).flowLogVOList) ? (row as any).flowLogVOList : []
    const firstLog = logs[0]
    const lastLog = logs[logs.length - 1]
    const completed = Boolean(lastLog?.endtime)
    cases.push({
      serialNo: String((row as any).aaz002 ?? '').trim(),
      itemName: String((row as any).handleItemName ?? '').trim() || '人社个人业务',
      startedAt: firstLog?.starttime ? String(firstLog.starttime) : null,
      status: completed ? 'completed' : 'processing',
      statusLabel: completed ? '已完成' : '办理中',
    })
  }
  const total = Number(data?.total ?? cases.length) || cases.length
  return {
    ...base,
    ok: true,
    code: cases.length > 0 ? 'HAS_CASE' : 'NO_CASE',
    message:
      cases.length > 0
        ? `已查询到${trimmedKeyword ? `“${trimmedKeyword}”相关` : ''}个人办件 ${total} 条`
        : trimmedKeyword
          ? `暂无“${trimmedKeyword}”相关的个人办件记录`
          : '暂无个人办件记录',
    subjectName: name || undefined,
    cases,
    total,
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
