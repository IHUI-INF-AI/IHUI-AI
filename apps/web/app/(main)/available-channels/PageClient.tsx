// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * 可用渠道公示页(2026-09-16 立)。
 *
 * 用户侧透明化:展示平台在售的每个上游渠道(按 provider_code 聚合)及其
 * 已上架模型数量、模型清单、价格区间与倍率区间。
 * 数据源 GET /api/relay/channels/public(公开,只暴露聚合信息,不泄漏上游 Key 与选路细节)。
 */
import { toUserFriendlyMessage } from '@ihui/shared/utils'
import { useTranslations } from 'next-intl'
import { useQuery } from '@tanstack/react-query'
import { Server, RefreshCw } from 'lucide-react'

import { Loading, Button, Card, CardContent, StatusPill } from '@ihui/ui-react'

import { fetchApi } from '@/lib/api'
import { formatCny } from '@/lib/display-currency'
import { resolveVendorDisplayName } from '@/components/chat/fallback-models'
import { Empty } from '@/components/common'
import { ErrorState } from '@/components/common/ErrorState'

/** 与 relay-public.ts 的 ChannelAcc 输出一致 */
interface PublicChannel {
  providerCode: string
  channelName: string
  modelCount: number
  models: string[]
  modelsTruncated: boolean
  minInputPricePer1k: number
  maxInputPricePer1k: number
  minOutputPricePer1k: number
  maxOutputPricePer1k: number
  minMultiplier: number
  maxMultiplier: number
  visibility: 'public'
}

/** 分/千 token → 元/百万 token(×10)并按展示币种换算;极低价自动保留更多小数 */
function price(v: number): string {
  const n = Number(v ?? 0)
  if (!Number.isFinite(n) || n === 0) return formatCny(0)
  return formatCny(n * 10)
}

/** 倍率区间显示:min === max 时只显示一个值 */
function multiplierRange(min: number, max: number): string {
  const a = Number(min ?? 1).toFixed(2)
  const b = Number(max ?? 1).toFixed(2)
  return a === b ? `×${a}` : `×${a} ~ ×${b}`
}

export default function AvailableChannelsClient() {
  const t = useTranslations('availableChannels')
  const tChat = useTranslations('chat')

  const { data, isLoading, error, refetch, isFetching } = useQuery({
    queryKey: ['relay', 'channels', 'public'],
    queryFn: async () => {
      const r = await fetchApi<{ channels: PublicChannel[] }>('/api/relay/channels/public')
      if (!r.success) throw new Error(r.error)
      return r.data.channels
    },
  })

  const channels = data ?? []

  return (
    <div className="mx-auto w-full max-w-4xl space-y-4 px-4 py-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h1 className="page-title">{t('title')}</h1>
          <p className="page-subtitle">{t('subtitle')}</p>
        </div>
        <Button size="sm" variant="outline" onClick={() => refetch()} disabled={isFetching}>
          <RefreshCw className={isFetching ? 'h-4 w-4 animate-spin' : 'h-4 w-4'} aria-hidden />
          <span>{t('refresh')}</span>
        </Button>
      </div>

      {isLoading ? (
        <div className="flex items-center justify-center py-12 text-muted-foreground">
          <Loading iconOnly size="md" className="mr-2 h-4 w-4" />
          <span>{t('loading')}</span>
        </div>
      ) : error ? (
        <ErrorState
          message="渠道数据加载失败"
          hint={toUserFriendlyMessage(error)}
          onRetry={() => void refetch()}
          retryLabel="重试"
        />
      ) : channels.length === 0 ? (
        <Empty title={t('empty')} variant="dense" />
      ) : (
        <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,300px),1fr))] gap-3">
          {channels.map((c) => (
            <Card key={c.providerCode}>
              <CardContent className="min-[640px]:p-3 space-y-3 p-3">
                <div className="flex items-center gap-2">
                  <div className="rounded-md bg-muted p-1.5">
                    <Server className="h-4 w-4" aria-hidden />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-body font-medium">{c.channelName}</p>
                    <p className="truncate text-label text-muted-foreground">
                      {resolveVendorDisplayName(c.providerCode, tChat)}
                    </p>
                  </div>
                  <StatusPill className="rounded-md bg-muted px-2 py-0.5 text-label tabular-nums">
                    {t('models')} {c.modelCount}
                  </StatusPill>
                </div>

                <dl className="grid grid-cols-2 gap-2 text-label">
                  <div>
                    <dt className="text-muted-foreground">{t('inputPrice')}</dt>
                    <dd className="tabular-nums">
                      {price(c.minInputPricePer1k)} ~ {price(c.maxInputPricePer1k)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-muted-foreground">{t('outputPrice')}</dt>
                    <dd className="tabular-nums">
                      {price(c.minOutputPricePer1k)} ~ {price(c.maxOutputPricePer1k)}
                    </dd>
                  </div>
                  <div className="col-span-2">
                    <dt className="text-muted-foreground">{t('multiplier')}</dt>
                    <dd className="tabular-nums">
                      {multiplierRange(c.minMultiplier, c.maxMultiplier)}
                    </dd>
                  </div>
                </dl>

                <div className="flex flex-wrap gap-1">
                  {c.models.slice(0, 8).map((m) => (
                    <span
                      key={m}
                      className="rounded-md bg-muted px-1.5 py-0.5 text-size-caption text-muted-foreground"
                    >
                      {m}
                    </span>
                  ))}
                  {(c.modelsTruncated || c.models.length > 8) && (
                    <span className="rounded-md bg-muted px-1.5 py-0.5 text-size-caption text-muted-foreground">
                      {t('moreModels', { count: c.modelCount - Math.min(8, c.models.length) })}
                    </span>
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
