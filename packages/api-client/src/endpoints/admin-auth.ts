// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * B 端用户中心管API
 * 对接后端 apps/api/src/routes/admin/ auth-* / user-roles / system-login-logs 模块,
 * 覆盖 auth-accounts / auth-info / auth-role / auth-tokens / auth-user-vip / auth-vip-level / auth-sms-temp / user-roles / login-logs 九大模块 */
import type { ApiResult } from '@ihui/types';


import { fetchApi } from '../client.js';



// ===================== 类型定义 =====================

/** 第三方账号关userThirdPartyAccounts) */


/** 用户认证身份信息(userAuthInfo) */


/** 角色(roles) */
interface AuthRole {
  id: string
  name: string
  displayName: string
  description?: string | null
  scope?: string
  createdAt: string
  updatedAt?: string
  [key: string]: unknown
}

/** 用户令牌(userSk) */
export interface AuthToken {
  id: string
  userId: string
  key: string
  name?: string
  status?: number
  expiresAt?: string
  createdAt: string
  updatedAt?: string
  [key: string]: unknown
}

/** 用户 VIP 进度(userVips) */
export interface AuthUserVip {
  id: string
  userId: string
  vipLevelId?: string | number
  startTime?: string
  endTime?: string
  status?: number
  createdAt: string
  updatedAt?: string
  [key: string]: unknown
}

/** VIP 等级(vipLevels) */


/** 短信模板(messageTemplates, channel=sms) */


/** 用户角色关联(userRoles) */
interface AuthUserRole {
  id: string
  userId: string
  roleId: string
  scopeResourceId?: string | null
  createdAt: string
  [key: string]: unknown
}

/** 登录日志(sysLogininfor) */
export interface LoginLog {
  infoId?: number
  loginName?: string
  ipaddr?: string
  loginLocation?: string
  browser?: string
  os?: string
  status?: string
  msg?: string
  loginTime?: string
  [key: string]: unknown
}

/** 通用删除结果 */
export interface DeleteResult {
  id: string
  deleted: boolean
}

// ===================== auth-accounts（第三方账号关联=====================











// ===================== auth-info（用户认证身份信息） =====================











// ===================== auth-role（角色） =====================



export async function getAuthRole(id: string): Promise<ApiResult<AuthRole>> {
  return fetchApi<AuthRole>(`/api/admin/auth-role/${id}`)
}



export async function updateAuthRole(
  id: string,
  body: {
    name?: string
    displayName?: string
    description?: string | null
    scope?: string
  },
): Promise<ApiResult<AuthRole>> {
  return fetchApi<AuthRole>(`/api/admin/auth-role/${id}`, {
    method: 'PUT',
    body: JSON.stringify(body),
  })
}



// ===================== auth-tokens（用户令牌） =====================











// ===================== auth-user-vip（用VIP 进度=====================











// ===================== auth-vip-level（VIP 等级=====================











// ===================== auth-sms-temp（短信模板） =====================











// ===================== user-roles（用户角色关联） =====================





export async function addUserRole(body: {
  userId: string
  roleId: string
  scopeResourceId?: string | null
}): Promise<ApiResult<AuthUserRole>> {
  return fetchApi<AuthUserRole>('/api/admin/user-roles', {
    method: 'POST',
    body: JSON.stringify(body),
  })
}

export async function updateUserRole(
  id: string,
  body: Partial<AuthUserRole>,
): Promise<ApiResult<AuthUserRole>> {
  return fetchApi<AuthUserRole>(`/api/admin/user-roles/${id}`, {
    method: 'PUT',
    body: JSON.stringify(body),
  })
}



// ===================== login-logs（登录日志） =====================










// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠