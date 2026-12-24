// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { useTranslations } from 'next-intl'
import { Badge } from '@/components/data'
import { cn } from '@/lib/utils'
import type { WechatAccountStatus } from '@ihui/types'

const STATUS_KEYS: Record<
  WechatAccountStatus,
  'statusDisconnected' | 'statusConnecting' | 'statusAwaitingScan' | 'statusOnline' | 'statusExpired' | 'statusError'
> = {
  disconnected: 'statusDisconnected',
  connecting: 'statusConnecting',
  awaiting_scan: 'statusAwaitingScan',
  online: 'statusOnline',
  expired: 'statusExpired',
  error: 'statusError',
}

const STATUS_VARIANT: Record<
  WechatAccountStatus,
  'default' | 'success' | 'warning' | 'danger'
> = {
  disconnected: 'default',
  connecting: 'warning',
  awaiting_scan: 'warning',
  online: 'success',
  expired: 'danger',
  error: 'danger',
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
  const t = useTranslations('admin.wechatCommon')
  return (
    <Badge variant={STATUS_VARIANT[status]} className={className}>
      <span className={cn('h-1.5 w-1.5 shrink-0 rounded-full bg-current opacity-80')} aria-hidden />
      {t(STATUS_KEYS[status])}
    </Badge>
  )
}

interface WechatPushHealthView {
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

// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠