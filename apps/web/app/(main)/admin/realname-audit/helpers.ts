// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

export const RESOURCE = '/api/auth/realname/list'
export const AUDIT_RESOURCE = '/api/auth/realname'
export const AUTO_AUDIT_RESOURCE = '/api/auth/realname/auto-audit'
export const PERM = 'auth:auth_info'
export const PAGE_SIZE = 10

export type StatusValue = 'pending' | 'approved' | 'rejected'

export const STATUS_TABS: Array<{ value: StatusValue | 'all'; label: string }> = [
  { value: 'pending', label: '待审核' },
  { value: 'approved', label: '已通过' },
  { value: 'rejected', label: '已拒绝' },
  { value: 'all', label: '全部' },
]

export const STATUS_LABEL: Record<string, string> = {
  unverified: '未认证',
  pending: '审核中',
  approved: '已通过',
  rejected: '已拒绝',
}

export const STATUS_CLASS: Record<string, string> = {
  unverified: 'bg-muted text-muted-foreground',
  pending: 'bg-amber-500/10 text-amber-600 dark:text-amber-500',
  approved: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-500',
  rejected: 'bg-destructive/10 text-destructive',
}

/** 身份证只展示前 6 后 4,后台列表不铺全量号码。 */
export function maskIdCard(idCard: string | null): string {
  if (!idCard) return '-'
  const value = idCard.trim()
  if (value.length <= 10) return value
  return `${value.slice(0, 6)}********${value.slice(-4)}`
}

export function shortUserUuid(userUuid: string): string {
  return userUuid.length > 13 ? `${userUuid.slice(0, 8)}…${userUuid.slice(-4)}` : userUuid
}

/**
 * 核验方式展示（只认服务端写入的核验来源）。
 * - ncidas：国家网络身份认证公共服务（公安联网核验）
 * - format-check / auto：只做身份证号格式与校验位预审
 * - manual：管理员人工审核
 * 未知值（如客户端提交渠道 pc/h5）一律显示“未标注”，不得冒充核验方式。
 */
export function verificationLabel(authSource: string | null): string {
  if (!authSource) return '未标注'
  if (authSource === 'ncidas' || authSource === 'ctid' || authSource === 'eid') {
    return '国家网络身份认证'
  }
  if (authSource === 'format-check' || authSource === 'auto') return '格式预审'
  if (authSource === 'manual') return '人工审核'
  return '未标注'
}

/** 提交渠道展示（仅用于未通过记录，和核验方式分开）。 */
export function sourceLabel(authSource: string | null): string {
  if (!authSource) return '未标注'
  if (authSource === 'pc') return '电脑端提交'
  if (authSource === 'h5') return 'H5 提交'
  if (authSource === 'miniapp') return '小程序提交'
  if (authSource === 'app') return 'App 提交'
  return '未标注'
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
