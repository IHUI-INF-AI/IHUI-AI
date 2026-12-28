// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 跨端分享纯逻辑工具(零平台依赖)
 *
 * 消除 miniapp-taro utils/share.ts 中 getSharePath/getShareInfo/getTimelineShareInfo
 * 的纯逻辑部分。各端通过注入 ShareDefaults(端独占配置)和 inviteCode(从 storage 读取)
 * 复用本模块,保留 Taro API 调用(showShareMenu 等)在端内。
 */
import { SHARE_PARAM } from '../constants/share'
import type { ShareInfo, TimelineShareInfo } from '@ihui/types'

/** 邀请注册页路径(全项目唯一落点,不要再写旧 `/register?inviteCode=`)。 */
const INVITE_REGISTER_PATH = '/sso/register'

/** 拼邀请注册页路径:注册页读取 inviteCode 自动填入并绑定推荐人。 */
export function buildInviteRegisterPath(code: string): string {
  const trimmed = code.trim()
  return trimmed
    ? `${INVITE_REGISTER_PATH}?inviteCode=${encodeURIComponent(trimmed)}`
    : INVITE_REGISTER_PATH
}

/** 拼完整邀请链接(域名 + 邀请注册页路径)。 */
export function buildInviteRegisterUrl(code: string, origin: string): string {
  return `${origin.replace(/\/+$/, '')}${buildInviteRegisterPath(code)}`
}

/**
 * 拼积分邀请码注册页路径:注册页读取 invitationCode 并随注册请求提交，双方获得智汇值奖励。
 * 与 buildInviteRegisterPath(inviteCode=推荐人绑定)是两套不同奖励，查询参数必须区分。
 */
export function buildInvitationCodeRegisterPath(code: string): string {
  const trimmed = code.trim()
  return trimmed
    ? `${INVITE_REGISTER_PATH}?invitationCode=${encodeURIComponent(trimmed)}`
    : INVITE_REGISTER_PATH
}

/** 拼完整积分邀请链接(域名 + 邀请注册页路径)。 */
export function buildInvitationCodeRegisterUrl(code: string, origin: string): string {
  return `${origin.replace(/\/+$/, '')}${buildInvitationCodeRegisterPath(code)}`
}

/** 端独占的分享默认值配置(各端通过此对象注入 title/imageUrl/fallbackPath) */
export interface ShareDefaults {
  defaultTitle: string
  defaultImageUrl: string
  fallbackPath: string
}

/**
 * 构建分享路径:在 path 上追加 source + inviteCode 参数。
 *
 * 行为(与原 miniapp-taro utils/share.ts 一致):
 * - inviteCode 默认空字符串(仍追加 inviteCodeParam=)
 * - 若 path 已含 '?',追加 '&';否则追加 '?'
 */
export function getSharePath(path: string, inviteCode = ''): string {
  const query = `${SHARE_PARAM.SOURCE_PARAM}=${SHARE_PARAM.SOURCE_VALUE}&${SHARE_PARAM.INVITE_CODE_PARAM}=${inviteCode}`
  return path.includes('?') ? `${path}&${query}` : `${path}?${query}`
}

/**
 * 构建朋友圈分享 query 字符串(独立导出,方便单独复用)。
 */
function getTimelineQuery(inviteCode = ''): string {
  return `${SHARE_PARAM.SOURCE_PARAM}=${SHARE_PARAM.SOURCE_VALUE}&${SHARE_PARAM.INVITE_CODE_PARAM}=${inviteCode}`
}

/**
 * 构建好友分享信息对象(纯逻辑,无 storage / Taro 依赖)。
 * path 为空时使用 defaults.fallbackPath,title/imageUrl 为空时使用默认值。
 */
export function getShareInfo(opts: {
  defaults: ShareDefaults
  path?: string
  title?: string
  imageUrl?: string
  inviteCode?: string
}): ShareInfo {
  const { defaults, path, title, imageUrl, inviteCode = '' } = opts
  return {
    title: title || defaults.defaultTitle,
    path: getSharePath(path || defaults.fallbackPath, inviteCode),
    imageUrl: imageUrl || defaults.defaultImageUrl,
  }
}

/**
 * 构建朋友圈分享信息对象(纯逻辑,无 storage / Taro 依赖)。
 */
export function getTimelineShareInfo(opts: {
  defaults: ShareDefaults
  title?: string
  imageUrl?: string
  inviteCode?: string
}): TimelineShareInfo {
  const { defaults, title, imageUrl, inviteCode = '' } = opts
  return {
    title: title || defaults.defaultTitle,
    query: getTimelineQuery(inviteCode),
    imageUrl: imageUrl || defaults.defaultImageUrl,
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
