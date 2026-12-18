// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * 远程页的通道状态条与两枚小件(2026-12-09 从 RemoteConsole 拆出)。
 *
 * 通道条是这个页面的「健康灯」:用户不看日志,只看这一行是绿是红、点一下能不能自愈。
 * StatusDot 与 describeAgo 跟着一起搬,是因为它们只有展示语义,不带状态。
 */

import { Cloud, RefreshCw } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { cn } from '@/lib/utils'
import type { ChannelState } from './remote-types'
import { Button } from '@ihui/ui-react'

export type RemoteT = (
  key:
    | 'agoJustNow'
    | 'agoMinutes'
    | 'agoHours'
    | 'agoDays',
  values?: { count: number },
) => string

export function describeAgo(ts: number, translate: RemoteT): string {
  const diff = Math.max(0, Date.now() - ts)
  if (diff < 60_000) return translate('agoJustNow')
  if (diff < 3_600_000) return translate('agoMinutes', { count: Math.floor(diff / 60_000) })
  if (diff < 86_400_000) return translate('agoHours', { count: Math.floor(diff / 3_600_000) })
  return translate('agoDays', { count: Math.floor(diff / 86_400_000) })
}

export function StatusDot({ tone }: { tone: 'online' | 'offline' | 'idle' | 'busy' }) {
  return (
    <span
      className={cn(
        'inline-block h-1.5 w-1.5 shrink-0 rounded-full',
        tone === 'online' && 'bg-emerald-500',
        tone === 'offline' && 'bg-destructive',
        tone === 'idle' && 'bg-muted-foreground/50',
        tone === 'busy' && 'animate-pulse bg-amber-500',
      )}
    />
  )
}

interface Props {
  channel: ChannelState | null
  busy: boolean
  serverBacked: boolean
  hostsError: string | null
  onRefresh: () => void
  onRepair: () => void
}

export function RemoteChannelBar({
  channel,
  busy,
  serverBacked,
  hostsError,
  onRefresh,
  onRepair,
}: Props) {
  const t = useTranslations('remote')
  const online = channel?.online === true
  return (
    <div className="flex flex-wrap items-center gap-3 rounded-xl bg-card px-3 py-2">
      <div className="flex items-center gap-2">
        <StatusDot tone={busy ? 'busy' : online ? 'online' : 'offline'} />
        <span className="font-[weight:inherit] text-body text-foreground">
          {busy ? t('checkingChannel') : online ? t('channelOnline') : t('channelOffline')}
        </span>
        {online && typeof channel?.latencyMs === 'number' && (
          <span className="font-[weight:inherit] text-label text-muted-foreground">
            {t('channelLatencyPort', { latency: channel.latencyMs, port: channel.port })}
          </span>
        )}
        {!online && channel?.error && (
          <span className="font-[weight:inherit] text-label text-destructive">{channel.error}</span>
        )}
      </div>
      <div className="flex items-center gap-1.5">
        <Button
          variant="bare"
          type="button"
          onClick={onRefresh}
          className="h-auto font-[weight:inherit] flex items-center gap-1 rounded-md px-2 py-1 text-label text-muted-foreground hover:bg-accent hover:text-foreground"
        >
          <RefreshCw className={cn('h-3.5 w-3.5', busy && 'animate-spin')} />
          {t('refresh')}
        </Button>
        {!online && (
          <Button
            type="button"
            onClick={onRepair}
            disabled={busy}
            className="flex items-center gap-1 rounded-md bg-cta px-2.5 py-1 text-label font-medium text-cta-foreground hover:opacity-90 disabled:opacity-60"
          >
            {t('repairTunnel')}
          </Button>
        )}
      </div>
      <div className="font-[weight:inherit] ml-auto flex items-center gap-2 text-label text-muted-foreground">
        <Cloud className="h-3.5 w-3.5" />
        {serverBacked
          ? t('hostsCloud')
          : hostsError
            ? t('hostsCloudDown')
            : t('hostsSyncing')}
      </div>
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
