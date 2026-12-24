// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * 桥体检卡：不用再开 PowerShell 去 curl /status。
 *
 * 显示的是真话：桥连不上就是连不上，并把「3 秒没响应」「HTTP 401」「没配地址」分开说，
 * 因为这些情况的修法完全不同——端口没开、密钥不对、账号没配桥地址。
 */

import { toFriendlyOr } from '@ihui/shared/utils/error-messages'
import { useTranslations } from 'next-intl'
import { useQuery } from '@tanstack/react-query'
import { Button, Card, CardContent } from '@ihui/ui-react'
import { wechatHubApi } from './wechat-hub-api'

function dotClass(view: { reachable: boolean; online: boolean | null } | undefined): string {
  if (!view) return 'bg-muted-foreground'
  if (!view.reachable) return 'bg-red-500'
  if (view.online === false) return 'bg-amber-500'
  return 'bg-emerald-500'
}

export default function BridgeStatusCard({ accountId }: { accountId: string }) {
  const t = useTranslations('admin.wechatBridgeStatus')
  const verdict = (
    v:
      | {
          reachable: boolean
          online: boolean | null
          error: string | null
        }
      | undefined,
  ): string => {
    if (!v) return t('probing')
    if (!v.reachable) return t('unreachable')
    if (v.online === false) return t('onlineNoWechat')
    if (v.error) return v.error
    return t('online')
  }
  const query = useQuery({
    queryKey: ['wechat-hub', 'bridge-status', accountId],
    queryFn: () => wechatHubApi.bridgeStatus(accountId),
    // 桥状态变化快，30 秒自己再探一次，避免面板显示的还是启动时的老状态
    refetchInterval: 30_000,
    staleTime: 10_000,
  })
  const view = query.data

  return (
    <Card>
      <CardContent className="space-y-2">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className={`inline-block h-2 w-2 rounded-full ${dotClass(view)}`} />
            <span className="text-body font-medium">{t('title')}</span>
            <span className="font-[weight:inherit] text-label text-muted-foreground">
              {verdict(view)}
            </span>
          </div>
          <Button
            variant="ghost"
            size="sm"
            disabled={query.isFetching}
            onClick={() => void query.refetch()}
          >
            {query.isFetching ? t('probingBtn') : t('reprobe')}
          </Button>
        </div>
        {view ? (
          <div className="font-[weight:inherit] grid grid-cols-2 gap-x-4 gap-y-1 text-label text-muted-foreground">
            <span>{t('address')}</span>
            <span className="truncate">{view.baseUrl || '—'}</span>
            <span>{t('driver')}</span>
            <span>{view.driver ?? '—'}</span>
            <span>{t('driverStatus')}</span>
            <span>{view.status ?? '—'}</span>
            <span>{t('queue')}</span>
            <span>{view.queued === null ? '—' : t('queueCount', { count: view.queued })}</span>
            <span>{t('latency')}</span>
            <span>{view.latencyMs} ms</span>
            <span>HTTP</span>
            <span>{view.httpStatus === null ? '—' : view.httpStatus}</span>
          </div>
        ) : null}
        {query.isError ? (
          <p className="font-[weight:inherit] text-label text-red-600 dark:text-red-400">
            {toFriendlyOr(query.error, t('probeFailed'))}
          </p>
        ) : null}
      </CardContent>
    </Card>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠