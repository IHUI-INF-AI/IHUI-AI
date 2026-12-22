// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 业务相关 API
 * 合并迁移自旧架构：checkin, ranking, tools, plaza, fund, trader, stock, groups, miniprogram, product-identity
 */
import type { ApiResult } from '@ihui/types';


import { fetchApi } from '../client.js';

import { buildQs, type PageData } from '../utils.js';


// ===================== 类型定义 =====================

export interface PageQuery {
  page?: number
  pageSize?: number
  [key: string]: string | number | undefined | null
}

/** 排行榜条*/
export interface RankingItem {
  id: string
  userId?: string
  nickname?: string
  avatar?: string
  rank: number
  score: number
  previousRank?: number
  trend?: 'up' | 'down' | 'same'
  extra?: Record<string, unknown>
  [key: string]: unknown
}

/** 工具 */
export interface ToolItem {
  id: string
  name: string
  description?: string
  icon?: string
  url?: string
  category?: string
  status?: number
  sort?: number
  [key: string]: unknown
}

/** 广场任务 */
export interface PlazaItem {
  id: string
  title: string
  description?: string
  type?: string
  types?: string[]
  categories?: string[]
  status?: string
  taskStatus?: string
  rejectReason?: string | null
  reviewedBy?: string | null
  reviewedAt?: string | null
  creator?: string
  creatorAvatar?: string
  createdAt?: string
  lowestPrice?: number | string | null
  peakPrice?: number | string | null
  contact?: string | null
  cycle?: string | null
  cycleUnit?: string | null
  closingTime?: string | null
  imgs?: string | string[] | null
  [key: string]: unknown
}

/** 基金 */
export interface Fund {
  id: string
  code: string
  name: string
  type?: string
  netValue?: number
  netValueDate?: string
  growth?: number
  growthRate?: number
  [key: string]: unknown
}

/** 交易*/
export interface Trader {
  id: string
  userId?: string
  nickname: string
  avatar?: string
  level?: number
  profitRate?: number
  followers?: number
  [key: string]: unknown
}

/** 股票 */
export interface Stock {
  id: string
  code: string
  name: string
  market?: string
  price?: number
  change?: number
  changeRate?: number
  volume?: number
  [key: string]: unknown
}

/** 群组 */
export interface Group {
  id: string
  name: string
  description?: string
  avatar?: string
  ownerId?: string
  memberCount?: number
  type?: string
  status?: number
  createdAt: string
  [key: string]: unknown
}

/** 小程*/
interface Miniprogram {
  id: string
  appId: string
  name: string
  description?: string
  logo?: string
  qrcode?: string
  category?: string
  status?: number
  [key: string]: unknown
}

/** 产品身份标识 */
export interface ProductIdentity {
  id: string
  productId: string
  productName?: string
  identityType?: string
  identityValue?: string
  status?: number
  verified?: boolean
  createdAt: string
  [key: string]: unknown
}

// ===================== checkin(签到)—— 2026-09-28 门 8 死调用清账:整族删除 =====================
// 旧 RuoYi 架构的 checkin/checkin/record CRUD 九枚函数在本仓**零消费方**(apps/** 现读),
// 后端从未注册过这一族(/api/checkin* 五处被门 8 判死;真签到面是 POST /api/user/check-in、
// GET /api/user/check-in/status、GET /api/sign-in/history 与小程序兼容面 POST /study/signin)。
// 门 8 红行给出的两条正路是"补后端路由或删死调用",为一族无人调用的旧 CRUD 补后端 = 凭空造功能,
// 故取删。类型 Checkin/CheckinRecord 一并摘(仅本文件自用)。恢复走 git 历史,§7 三问已量。

// ===================== ranking（排行榜=====================

/** 获取排行榜列*/
export async function getRanking(
  query: PageQuery & { type?: string; period?: string } = {},
): Promise<ApiResult<PageData<RankingItem>>> {
  return fetchApi<PageData<RankingItem>>(`/api/ranking${buildQs(query)}`)
}

// 2026-10-30 g35-s8 死端点簇清账:删除 getUserRanking —— GET /api/ranking/me 两引擎零注册
// (在册只有 GET /api/ranking),全仓零消费方。

// ===================== tools（工具） =====================

/** 获取工具列表 */
export async function getTools(
  query: PageQuery & { category?: string } = {},
): Promise<ApiResult<PageData<ToolItem>>> {
  return fetchApi<PageData<ToolItem>>(`/api/tools${buildQs(query)}`)
}

/** 获取工具详情 */


/** 创建工具 */


/** 更新工具 */
export async function updateTool(
  id: string,
  input: Partial<ToolItem>,
): Promise<ApiResult<ToolItem>> {
  return fetchApi<ToolItem>(`/api/tools/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(input),
  })
}

/** 删除工具 */
export async function deleteTool(id: string): Promise<ApiResult<{ success: boolean }>> {
  return fetchApi<{ success: boolean }>(`/api/tools/${id}`, { method: 'DELETE' })
}

// ===================== plaza（广场） =====================

/** 获取广场列表 */
export async function getPlazaList(
  query: {
    page?: number
    pageSize?: number
    status?: string
    taskStatus?: string
    search?: string
    creator?: string
    types?: string[]
    categories?: string[]
  } = {},
): Promise<ApiResult<PageData<PlazaItem>>> {
  return fetchApi<PageData<PlazaItem>>(`/api/plaza/list${buildQs(query)}`)
}

/** 获取广场详情 */
export async function getPlazaDetail(id: string): Promise<ApiResult<PlazaItem>> {
  return fetchApi<PlazaItem>(`/api/plaza/${id}`)
}

/** 发布广场任务 */
export async function createPlaza(input: {
  title: string
  description: string
  lowestPrice?: number
  peakPrice?: number
  contact?: string
  cycle?: string
  cycleUnit?: string
  closingTime?: string
  imgs?: string | string[]
  types?: string[]
  categories?: string[]
}): Promise<ApiResult<PlazaItem>> {
  return fetchApi<PlazaItem>('/api/plaza', {
    method: 'POST',
    body: JSON.stringify(input),
  })
}

/** 更新广场任务 */


/** 删除广场任务 */


// ===================== fund（基金） =====================

/** 获取基金列表 */


/** 获取基金详情 */


/** 获取基金净值历*/


// ===================== trader（交易者） =====================

/** 获取交易者列*/


/** 获取交易者详*/


/** 关注交易*/


/** 取消关注交易*/


// ===================== stock（股票） =====================

// 2026-10-30 g35-s8 死端点簇清账:删除 getStocks —— GET /api/stock 两引擎零注册,全仓零消费方。

/** 获取股票详情 */


// 2026-10-22 G-962 #81 摘除:GET /api/stock/:code/quote 从未注册(stock.ts 仅有
// token-balance/analyse/history),全仓零消费方。

// ===================== groups（群组） =====================

/** 获取群组列表 */
export async function getGroups(
  query: PageQuery & { type?: string } = {},
): Promise<ApiResult<PageData<Group>>> {
  return fetchApi<PageData<Group>>(`/api/groups${buildQs(query)}`)
}

/** 获取群组详情 */
export async function getGroupDetail(id: string): Promise<ApiResult<Group>> {
  return fetchApi<Group>(`/api/groups/${id}`)
}

/** 创建群组 */
export async function createGroup(input: Partial<Group>): Promise<ApiResult<Group>> {
  return fetchApi<Group>('/api/groups', {
    method: 'POST',
    body: JSON.stringify(input),
  })
}

/** 更新群组 */
export async function updateGroup(id: string, input: Partial<Group>): Promise<ApiResult<Group>> {
  return fetchApi<Group>(`/api/groups/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(input),
  })
}

/** 删除群组 */
export async function deleteGroup(id: string): Promise<ApiResult<{ success: boolean }>> {
  return fetchApi<{ success: boolean }>(`/api/groups/${id}`, { method: 'DELETE' })
}

/** 加入群组（后端为组所有者/管理员添加成员形态，userId 必填） */
export async function joinGroup(
  id: string,
  userId: string,
): Promise<ApiResult<{ success: boolean }>> {
  return fetchApi<{ success: boolean }>(`/api/groups/${id}/members`, {
    method: 'POST',
    body: JSON.stringify({ userId }),
  })
}

/** 退出群组（本人退出：userId 传当前用户） */


// ===================== miniprogram（小程序=====================

/** 获取小程序列*/


/** 获取小程序详*/


/** 创建小程*/
export async function createMiniprogram(
  input: Partial<Miniprogram>,
): Promise<ApiResult<Miniprogram>> {
  return fetchApi<Miniprogram>('/api/miniprogram', {
    method: 'POST',
    body: JSON.stringify(input),
  })
}

/** 更新小程*/
export async function updateMiniprogram(
  id: string,
  input: Partial<Miniprogram>,
): Promise<ApiResult<Miniprogram>> {
  return fetchApi<Miniprogram>(`/api/miniprogram/${id}`, {
    method: 'PUT',
    body: JSON.stringify(input),
  })
}

/** 删除小程*/
export async function deleteMiniprogram(id: string): Promise<ApiResult<{ success: boolean }>> {
  return fetchApi<{ success: boolean }>(`/api/miniprogram/${id}`, { method: 'DELETE' })
}

// ===================== product-identity（产品身份标识） =====================

/** 获取产品身份标识列表 */


/** 获取产品身份标识详情 */


/** 创建产品身份标识 */


/** 更新产品身份标识 */


/** 删除产品身份标识（后端仅 PATCH 在册，以 status=disabled 软删） */


/** 验证产品身份标识 */
export async function verifyProductIdentity(input: {
  productId: string
  identityType: string
  identityValue: string
}): Promise<ApiResult<{ verified: boolean; product?: ProductIdentity }>> {
  return fetchApi<{ verified: boolean; product?: ProductIdentity }>(
    '/api/product-identity/verify',
    {
      method: 'POST',
      body: JSON.stringify(input),
    },
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠