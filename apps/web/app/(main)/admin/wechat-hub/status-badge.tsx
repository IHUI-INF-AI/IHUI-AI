// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { cn } from '@/lib/utils'
import type { WechatAccountStatus } from '@ihui/types'

const STATUS_META: Record<WechatAccountStatus, { label: string; className: string }> = {
  disconnected: { label: '未连接', className: 'bg-muted text-muted-foreground' },
  connecting: { label: '连接中', className: 'bg-sky-500/10 text-sky-700 dark:text-sky-300' },
  awaiting_scan: {
    label: '等待扫码',
    className: 'bg-amber-500/10 text-amber-700 dark:text-amber-300',
  },
  online: {
    label: '在线',
    className: 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300',
  },
  expired: { label: '已过期', className: 'bg-red-500/10 text-red-700 dark:text-red-300' },
  error: { label: '异常', className: 'bg-red-500/10 text-red-700 dark:text-red-300' },
}

/** 账号行状态点颜色（与状态徽章同一套语义）。 */
export const WECHAT_STATUS_DOT_CLASS: Record<WechatAccountStatus, string> = {
  disconnected: 'bg-muted-foreground/50',
  connecting: 'bg-sky-500',
  awaiting_scan: 'bg-amber-500',
  online: 'bg-emerald-500',
  expired: 'bg-red-500',
  error: 'bg-red-500',
}

export function WechatStatusBadge({
  status,
  className,
}: {
  status: WechatAccountStatus
  className?: string
}) {
  const meta = STATUS_META[status]
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 text-label font-medium',
        meta.className,
        className,
      )}
    >
      <span className={cn('h-1.5 w-1.5 shrink-0 rounded-full bg-current opacity-80')} aria-hidden />
      {meta.label}
    </span>
  )
}

export interface WechatPushHealthView {
  ready: boolean
  reason: string | null
  updatedAt: string | null
}

/** 读取 iLink 主动推送健康度（metadata.pushHealth）；没有记录时返回 null，不伪造状态。 */
export function readWechatPushHealth(
  metadata: Record<string, unknown>,
): WechatPushHealthView | null {
  const raw = metadata.pushHealth
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return null
  const record = raw as Record<string, unknown>
  if (typeof record.ready !== 'boolean') return null
  return {
    ready: record.ready,
    reason: typeof record.reason === 'string' && record.reason ? record.reason : null,
    updatedAt: typeof record.updatedAt === 'string' ? record.updatedAt : null,
  }
}

/** 主动推送不可用时单独标出来：收信在线不代表现在能主动发消息。 */
export function WechatPushHealthBadge({
  metadata,
  className,
}: {
  metadata: Record<string, unknown>
  className?: string
}) {
  const health = readWechatPushHealth(metadata)
  if (!health || health.ready) return null
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-md bg-amber-500/10 px-2 py-0.5 text-label font-medium text-amber-700 dark:text-amber-300',
        className,
      )}
    >
      主动推送待续期
    </span>
  )
}

export const BACKEND_LABELS: Record<string, string> = {
  ilink: 'iLink 官方',
  bridge: '本地桥',
  mock: 'Mock',
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
