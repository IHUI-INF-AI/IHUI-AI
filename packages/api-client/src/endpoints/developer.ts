// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 开发者相API
 * 合并迁移自旧架构：developer, sdks, packages, webhooks, oauth-apps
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

/** 开发者信(2026-08-26 对齐后端 /api/developer/info 实际返回:developer_applications 行)*/
export interface DeveloperInfo {
  id: string
  userId: string
  /** 开发者/企业名称 */
  name: string
  /** 申请简介(可空) */
  description?: string
  /** 开发者/企业网址(developer_applications.website,可空) */
  website?: string
  /** 申请状态:0 待审核 / 1 已通过 / 2 已拒绝(后端 integer,此处透传) */
  status: number
  createdAt: string
  updatedAt?: string
  /** 以下字段为历史/前端展示预留,后端当前不返回 */
  email?: string
  avatar?: string
  [key: string]: unknown
}

/** SDK 信息 */
interface SdkInfo {
  id: string
  name: string
  version: string
  platform: 'web' | 'android' | 'ios' | 'nodejs' | 'python' | 'go' | 'java'
  description?: string
  downloadUrl?: string
  docsUrl?: string
  status?: number
  releaseNotes?: string
  createdAt: string
  [key: string]: unknown
}

/** 套餐 */
export interface PackageInfo {
  id: string
  name: string
  description?: string
  type: 'free' | 'basic' | 'pro' | 'enterprise'
  price: number
  period?: 'month' | 'quarter' | 'year'
  callsLimit?: number
  qpsLimit?: number
  features?: string[]
  status?: number
  [key: string]: unknown
}

/** Webhook */
export interface Webhook {
  id: string
  url: string
  events: string[]
  secret?: string
  status?: 'active' | 'disabled'
  description?: string
  lastTriggeredAt?: string
  lastResponseStatus?: number
  createdAt: string
  [key: string]: unknown
}

/** Webhook 投递记*/


/** OAuth 应用 */
export interface OauthApp {
  id: string
  clientId: string
  clientSecret?: string
  name: string
  description?: string
  logo?: string
  redirectUris: string[]
  homepageUrl?: string
  scopes?: string[]
  status?: 'active' | 'disabled' | 'pending'
  type?: 'web' | 'native' | 'spa' | 'service'
  createdAt: string
  [key: string]: unknown
}

/** OAuth 授权记录 */


// ===================== developer（开发者） =====================

/** 获取当前开发者信*/


/** 获取开发者价格信*/
export async function getDeveloperPrice(): Promise<
  ApiResult<{ price: number; [key: string]: unknown }>
> {
  return fetchApi<{ price: number; [key: string]: unknown }>('/api/developer/price')
}

/** 申请成为开发(2026-08-26 入参对齐后端 z schema:name 必填 + description 可选)*/


/** 更新开发者信(2026-08-26 标注:后端无 PUT /api/developer/info,勿调用,保留兼容签名)*/


// 2026-10-30 g35-s8 死端点簇清账:删除 getDevelopers —— GET /api/developer 两引擎零注册,
// 全仓零消费方。

/** 审核开发者（管理员） */


// ===================== sdks（SDK=====================

/** 获取 SDK 列表 */


/** 获取 SDK 详情 */


/** 获取 SDK 最新版*/


/** 创建 SDK */
export async function createSdk(input: Partial<SdkInfo>): Promise<ApiResult<SdkInfo>> {
  return fetchApi<SdkInfo>('/api/sdks', {
    method: 'POST',
    body: JSON.stringify(input),
  })
}

/** 更新 SDK */


/** 删除 SDK（后端仅 PATCH 在册，以 status=deprecated 软删） */
export async function deleteSdk(id: string): Promise<ApiResult<{ success: boolean }>> {
  return fetchApi<{ success: boolean }>(`/api/sdks/${id}`, {
    method: 'PATCH',
    body: JSON.stringify({ status: 'deprecated' }),
  })
}

// ===================== packages（套餐） =====================

/** 获取套餐列表 */
export async function getPackages(
  query: { type?: PackageInfo['type'] } = {},
): Promise<ApiResult<PackageInfo[]>> {
  return fetchApi<PackageInfo[]>(`/api/packages${buildQs(query)}`)
}

/** 获取套餐详情 */


/** 创建套餐 */


/** 更新套餐 */


/** 删除套餐（后端仅 PATCH 在册，以 isActive=false 软删） */
export async function deletePackage(id: string): Promise<ApiResult<{ success: boolean }>> {
  return fetchApi<{ success: boolean }>(`/api/packages/${id}`, {
    method: 'PATCH',
    body: JSON.stringify({ isActive: false }),
  })
}

// ===================== webhooks =====================

/** 获取 Webhook 列表 */
export async function getWebhooks(query: PageQuery = {}): Promise<ApiResult<PageData<Webhook>>> {
  return fetchApi<PageData<Webhook>>(`/api/developer/webhooks${buildQs(query)}`)
}

/** 获取 Webhook 详情 */


/** 创建 Webhook */
export async function createWebhook(input: {
  url: string
  events: string[]
  description?: string
}): Promise<ApiResult<Webhook>> {
  return fetchApi<Webhook>('/api/developer/webhooks', {
    method: 'POST',
    body: JSON.stringify(input),
  })
}

// 2026-10-22 G-962 #92 摘除:PUT /api/developer/webhooks/:id 从未注册
// (webhooks.ts 只挂 GET/POST/DELETE/:id/test),全仓零消费方;恢复前先补路由与测试。

/** 删除 Webhook */
export async function deleteWebhook(id: string): Promise<ApiResult<{ success: boolean }>> {
  return fetchApi<{ success: boolean }>(`/api/developer/webhooks/${id}`, { method: 'DELETE' })
}

/** 测试 Webhook */


/** 获取 Webhook 投递记*/


/** 重投 Webhook */


// ===================== oauth-apps =====================

/** 获取 OAuth 应用列表 */


/** 获取 OAuth 应用详情 */


/** 创建 OAuth 应用 */


/** 更新 OAuth 应用 */


/** 删除 OAuth 应用 */


/** 重新生成 Client Secret */


/** 获取我授权的应用列表
 * 门 8 死调用清账(2026-09-28):上一版 /api/oauth-apps/my-authorized 从未注册(门只判了
 * 撤销那条,列表这条因模板串带 buildQs 落进"未判定"桶而隐身)——后端真路由是
 * GET /auth/oauth/my-authorized(auth-extended.ts:1640),返回 { items }(无分页),
 * 所以 PageQuery 参数一并摘掉,不留"能翻页"的假象。 */


/** 撤销授权(按 sessionId;别人的 sessionId 在后端是"0 命中 ⇒ deleted:false")
 * 门 8 死调用清账(2026-09-28):上一版 DELETE /api/oauth-apps/authorizations/${id} 从未注册;
 * 真路由 = DELETE /auth/oauth/my-authorized/:sessionId(auth-extended.ts:1647)。
 * 注意**不是** /settings/authorizations/:id —— 那条撤的是设备会话,不是 OAuth 授权。 */
export async function revokeAuthorization(id: string): Promise<ApiResult<{ deleted: boolean }>> {
  return fetchApi<{ deleted: boolean }>(`/api/auth/oauth/my-authorized/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  })
}

// =============================================================================
// 开发者订阅 + API 密钥(对齐后端 /developer/subscription 与 /developer/api-keys)
// =============================================================================

interface DeveloperSubscriptionInfo {
  id: string
  userId: string
  pricingId: string | null
  period: string | null
  startTime: string
  endTime: string
  status: number
  autoRenew: number
  orderId: string | null
}

/**
 * 我的开发者 API 密钥列表项(对齐后端 GET /developer/api-keys 返回的 SafeApiKey 子集)。
 * 注:secret 在 DB 中仅存哈希,列表永不返回;明文只在创建/轮换接口一次性返回。
 * 注:tokenBalance/tokenUsedTotal 等含 "token" 字段会被后端 response-sanitizer 遮蔽为 '***',
 * 故此处不声明这些字段(避免类型与运行时不符)。
 */
export interface DeveloperApiKeyItem {
  id: string
  name: string
  /** 公开标识(前缀 + 短码),非 secret,可安全展示/复制 */
  key: string
  status: 'active' | 'revoked'
  permissions: string[]
  rateLimit: number
  expiresAt: string | null
  createdAt: string
}

/** 我的开发者 API 密钥列表 */
export async function getDeveloperApiKeys(): Promise<ApiResult<{ list: DeveloperApiKeyItem[] }>> {
  return fetchApi<{ list: DeveloperApiKeyItem[] }>('/developer/api-keys')
}

/** 轮换 secret 返回值(明文 secret 仅此一次下发) */
interface RotatedDeveloperApiKey {
  apiKey: string
  secret: string
}

/** 轮换 API 密钥 secret(旧 secret 立即失效;web /settings/api-keys 同源) */
export async function rotateDeveloperApiKey(
  id: string,
): Promise<ApiResult<RotatedDeveloperApiKey>> {
  return fetchApi<RotatedDeveloperApiKey>(`/developer/keys/${encodeURIComponent(id)}/reset`, {
    method: 'POST',
  })
}

/** 开发者信息聚合(对齐后端 GET /api/developer/dev-info:账号 + 订阅 + 密钥摘要 + 申请信息) */
export interface DeveloperDevInfo {
  /** 登录账号信息(email/phone/nickname/username,可能为 null) */
  account: {
    email: string | null
    phone: string | null
    nickname: string | null
    username: string | null
  } | null
  /** 有效订阅(无订阅为 null) */
  subscription: DeveloperSubscriptionInfo | null
  /** API 密钥摘要(不含 secret;firstActiveKey 为公开标识 key,可安全展示/复制) */
  apiKeys: {
    count: number
    activeCount: number
    firstActiveKey: string | null
  }
  /** 开发者申请信息(未申请为 null;website 来自 developer_applications.website) */
  developer: {
    name: string
    description: string | null
    status: number
    website: string | null
  } | null
}

/** 开发者信息聚合(单次调用替代 subscription + api-keys + info 三连拼装) */
export async function getDeveloperDevInfo(): Promise<ApiResult<DeveloperDevInfo>> {
  return fetchApi<DeveloperDevInfo>('/api/developer/dev-info')
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠