// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import type { ApiResult } from '@ihui/types'

import { fetchApi } from '../client.js'
import { buildQs, type PageData, type PageQuery } from '../utils.js'
import type { AuthUser } from './auth.js'

export interface UserProfile {
  id: string
  username: string
  nickname: string
  avatar: string | null
  email: string | null
  phone: string | null
  bio: string | null
  gender: number | null
  birthday: string | null
  createdAt: string
  updatedAt: string
}

export interface UserStatistics {
  courseCount: number
  favoriteCount: number
  followingCount: number
  fansCount: number
  studyHours: number
  points: number
}

/**
 * 收藏列表项 —— 字段名一律取后端 `GET /api/favorites` 真实回传键:
 * `apps/api/src/db/social-queries.ts` 的 `findFavorites` = `userFavorites` 表列
 * (`id` / `userId` / `resourceType` / `resourceId` / `createdAt`)⊕ 富化的 `title`,
 * 与本包 `social.ts` 的 `addFavorite` / `checkFavorite` / `deleteFavorite` 同一套词汇。
 * 此前这里写的是 `targetId` / `targetType`,而库里与路由参数都叫 resource* ——
 * 移动端读 `item.targetType` 恒得 undefined,分类过滤、取消收藏、跳详情三件事一起静默失效。
 */
export interface FavoriteItem {
  id: string
  resourceType: string
  resourceId: string
  /** 由后端按 resourceType 批量关联取名;取不到时缺省 */
  title?: string
  createdAt: string
}

export interface FollowUser {
  id: string
  username: string
  nickname: string
  avatar: string | null
  bio: string | null
  followedAt: string
}

/**
 * 获取当前登录用户信息 — GET /api/auth/me
 * 后端返回 `{ user: AuthUser }`,此处解构返回 AuthUser 本体,便于调用方直接使用。
 * 与 auth.ts 的 getMe() 区别:getMe() 返回 `{ user: AuthUser }` 原始结构,getProfile() 返回 `AuthUser`。
 */
export async function getProfile(): Promise<ApiResult<AuthUser>> {
  const res = await fetchApi<{ user: AuthUser }>('/api/auth/me')
  if (!res.success) return res
  return { success: true, data: res.data.user }
}

export async function updateProfile(
  input: Partial<Pick<UserProfile, 'nickname' | 'avatar' | 'bio' | 'gender' | 'birthday'>>,
): Promise<ApiResult<UserProfile>> {
  return fetchApi<UserProfile>('/auth/profile', {
    method: 'PUT',
    body: JSON.stringify(input),
  })
}

export async function updatePassword(input: {
  oldPassword: string
  newPassword: string
}): Promise<ApiResult<{ success: boolean }>> {
  return fetchApi<{ success: boolean }>('/api/auth/profile/password', {
    method: 'PUT',
    body: JSON.stringify(input),
  })
}

export async function bindPhone(input: {
  phone: string
  code: string
}): Promise<ApiResult<{ success: boolean }>> {
  return fetchApi<{ success: boolean }>('/api/users/change-phone', {
    method: 'POST',
    body: JSON.stringify(input),
  })
}

/**
 * 更换手机号(2026-08-01 重构:需旧+新手机号双验证码,新号有账号则自动合并)
 *
 * 后端契约:POST /api/users/change-phone
 *   body: { oldPhone, oldCode, newPhone, newCode }
 *   - 校验旧手机号验证码 + 新手机号验证码
 *   - 新手机号已被其他账号绑定时,自动合并账号(以老账号信息为准)
 */
export async function replacePhone(input: {
  oldPhone: string
  oldCode: string
  newPhone: string
  newCode: string
}): Promise<ApiResult<{ success: boolean; user: { id: string; phone: string } }>> {
  return fetchApi<{ success: boolean; user: { id: string; phone: string } }>(
    '/api/users/change-phone',
    {
      method: 'POST',
      body: JSON.stringify(input),
    },
  )
}

export async function getUserStatistics(): Promise<ApiResult<UserStatistics>> {
  return fetchApi<UserStatistics>('/api/statistics/user-center')
}

export async function getFavorites(
  query: PageQuery = {},
): Promise<ApiResult<PageData<FavoriteItem>>> {
  return fetchApi<PageData<FavoriteItem>>(`/favorites${buildQs(query)}`)
}

export async function getFollowing(
  query: PageQuery = {},
): Promise<ApiResult<PageData<FollowUser>>> {
  return fetchApi<PageData<FollowUser>>(`/api/follows/following${buildQs(query)}`)
}

export async function getFans(query: PageQuery = {}): Promise<ApiResult<PageData<FollowUser>>> {
  return fetchApi<PageData<FollowUser>>(`/api/follows/followers${buildQs(query)}`)
}

/**
 * 等级/积分总览(2026-11-05 立,门 300 存量 A 类:web / RN / 小程序端内直拼
 * `/api/levels/current` 收口)。
 *
 * 后端真值:`apps/api/src/routes/gamification.ts:400` =
 * `findCurrentLevel(points.experience)` 的 `{ current, next, experience, progress }`
 * ⊕ `ensureUserPoints(userId)` 的积分行 `points`。
 * web 只读前四格、RN 用共享 `PointsLevelInfo`、小程序读 `current.name`/`experience`/`points.points`。
 */
export interface LevelTier {
  level: number
  name: string
  minExperience: number
}

/** 积分账户行(`ensureUserPoints` 的 zhihuiValueAccounts 表投影)。 */
export interface UserPointsAccount {
  points: number
  /** 今日赠送剩余（当日有效；旧回包可能没有这个字段） */
  dailyPoints?: number
  dailyPointsDate?: string | null
  totalEarned?: number
  totalSpent?: number
  level?: number
  experience?: number
}

/** 每日赠送额度状态（后端下发，前端不得硬编码 100）。 */
export interface DailyCreditInfo {
  date: string
  granted: number
  used: number
  remaining: number
  /** 本次赠送失效时刻（次日 00:00 Asia/Shanghai，ISO 8601） */
  expiresAt?: string
}

/** GET /api/levels/current 回包(current 恒有值:`findCurrentLevel` 空配置会抛错)。 */
export interface CurrentLevelInfo {
  current: LevelTier
  next: LevelTier | null
  experience: number
  progress: number
  /** 统一智汇值账户摘要（单位：分；展示时 ÷100 保留两位小数） */
  balanceCents?: number
  dailyCents?: number
  dailyDate?: string | null
  reservedCents?: number
  availableCents?: number
  totalEarnedCents?: number
  totalSpentCents?: number
  level?: number
  dailyCredit?: DailyCreditInfo
}

export async function getCurrentLevel(): Promise<ApiResult<CurrentLevelInfo>> {
  return fetchApi<CurrentLevelInfo>('/api/zhihui-value/levels/current')
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
