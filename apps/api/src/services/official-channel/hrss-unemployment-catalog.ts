// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import {
  invokeHrssServerApi,
  type HrssServerApiResult,
} from './hrss-server-client.js'
import {
  loadLatestOfficialSessionPayload,
} from './official-session-vault.js'
import { UNEMPLOYMENT_SERVICE_TITLES } from './social-insurance-scripts.js'

export interface HrssUnemploymentCatalogItem {
  jobType: string
  title: string
  available: boolean
  officialTitle: string | null
  handleItemCode: string | null
  modelId: string | null
}

export interface HrssUnemploymentCatalogResult {
  ok: boolean
  code: string
  message: string
  items: HrssUnemploymentCatalogItem[]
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
 * 同步吉林人社个人网厅“个人服务”中失业待遇相关事项的当前可用状态（只读）。
 * 依据官方 getService 返回的 57 项个人服务清单，按官方事项名称匹配；
 * 未在官方清单出现的事项标记为当前未开放，前端据此禁用入口，避免用户点击后找不到页面。
 */
export async function fetchHrssUnemploymentCatalog(): Promise<HrssUnemploymentCatalogResult> {
  const checkedAt = new Date().toISOString()
  const baseItems: HrssUnemploymentCatalogItem[] = Object.entries(UNEMPLOYMENT_SERVICE_TITLES).map(
    ([jobType, title]) => ({
      jobType,
      title,
      available: false,
      officialTitle: null,
      handleItemCode: null,
      modelId: null,
    }),
  )
  const base: HrssUnemploymentCatalogResult = {
    ok: false,
    code: 'UNKNOWN',
    message: '未获取到官方失业待遇事项清单',
    items: baseItems,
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
      message: '当前有效人社会话不是个人实名登录，查询失业待遇事项清单需要个人登录',
    }
  }
  const res = await invokeHrssServerApi(payload, '/api/service/getService', {
    aae140List: '["110","210","410"]',
    handleItemName: '',
    page: 1,
    rows: 100,
  })
  if (!res?.ok) {
    return {
      ...base,
      code: 'CATALOG_QUERY_FAILED',
      message: res?.message || '获取官方个人服务清单失败，请稍后重试',
    }
  }
  const data = unwrapData(res)
  const records = Array.isArray(data?.records) ? data.records : []
  const officialItems: Array<{ title: string; handleItemCode: string; modelId: string }> = []
  for (const record of records) {
    for (const item of Array.isArray(record?.list) ? record.list : []) {
      const officialTitle = String(item?.handleItemName ?? '').trim()
      const handleItemCode = String(item?.handleItemCode ?? '').trim()
      if (!officialTitle || !handleItemCode) continue
      officialItems.push({
        title: officialTitle,
        handleItemCode,
        modelId: String(item?.sxmodelid ?? item?.pathid ?? '').trim(),
      })
    }
  }
  const items = baseItems.map((entry) => {
    const want = entry.title.replace(/\s+/g, '')
    const match = officialItems.find((item) => {
      const official = item.title.replace(/\s+/g, '')
      return official === want || official.includes(want)
    })
    if (!match) return entry
    return {
      ...entry,
      available: true,
      officialTitle: match.title,
      handleItemCode: match.handleItemCode,
      modelId: match.modelId || null,
    }
  })
  const availableCount = items.filter((item) => item.available).length
  const unavailableTitles = items.filter((item) => !item.available).map((item) => item.title)
  return {
    ...base,
    ok: true,
    code: 'CATALOG_READY',
    message:
      unavailableTitles.length > 0
        ? `官方个人网厅当前可办理 ${availableCount} 项失业待遇事项；未开放：${unavailableTitles.join('、')}`
        : `官方个人网厅当前 ${availableCount} 项失业待遇事项均可办理`,
    items,
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
