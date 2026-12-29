// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toUserFriendlyMessage } from '@ihui/shared/utils'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { Gift } from 'lucide-react'
import { toast } from '@/components/common/Toaster'

import { apiOrThrow } from '@/lib/api'
import { formatDateTimeWithSeconds } from '@/lib/format'
import { Loading, Button, Card, CardContent, StatusPill } from '@ihui/ui-react'
import { formatZhihui } from '../format'

interface MallItem {
  id: string
  name: string
  description?: string
  pointsCost: number
  stock: number
  cover: string | null
  limitPerUser?: number
}

interface MallData {
  list: MallItem[]
  total: number
  balance?: number
}

interface MallOrder {
  id: string
  productName: string | null
  pointsCost: number
  status: string
  fulfillmentNote: string | null
  fulfilledAt: string | null
  cancelReason?: string | null
  cancelledAt?: string | null
  createdAt: string
}

const ORDER_STATUS_LABEL: Record<string, string> = {
  pending: '待处理',
  completed: '已完成',
  fulfilled: '已完成',
  cancelled: '已取消',
}

/** 积分中心「兑换」标签：余额 + 商品网格 + 兑换（与 RN 同用 /points/mall/redeem 新端点）。 */
export function PointsMallTab({ active }: { active: boolean }) {
  const t = useTranslations('points')
  const tm = useTranslations('pointsMall')
  const qc = useQueryClient()

  const mallQ = useQuery({
    queryKey: ['points', 'mall', 'redeem'],
    queryFn: () => apiOrThrow<MallData>('/api/zhihui-value/mall/redeem'),
    enabled: active,
  })

  const ordersQ = useQuery({
    queryKey: ['points', 'mall', 'orders'],
    queryFn: () => apiOrThrow<{ list: MallOrder[] }>('/api/zhihui-value/mall/redeem/orders'),
    enabled: active,
  })

  const redeemQ = useMutation({
    mutationFn: (id: string) =>
      apiOrThrow<{ orderId?: string; points?: number }>(`/api/zhihui-value/mall/redeem/${id}`, {
        method: 'POST',
      }),
    onSuccess: () => {
      toast.success(t('redeemSuccess'))
      void qc.invalidateQueries({ queryKey: ['points', 'mall', 'redeem'] })
      void qc.invalidateQueries({ queryKey: ['points', 'mall', 'orders'] })
      void qc.invalidateQueries({ queryKey: ['zhihui-value'] })
    },
    onError: (err: Error) => {
      toast.error(toUserFriendlyMessage(err) || t('redeemFailed'))
    },
  })

  const balance = mallQ.data?.balance ?? 0
  const items = mallQ.data?.list ?? []

  return (
    <div className="space-y-4">
      <div className="rounded-xl bg-emerald-500/10 px-4 py-3 text-center">
        <p className="text-label text-emerald-700 dark:text-emerald-300">{t('mallTitle')}</p>
        <p className="mt-1 text-display font-bold tabular-nums text-emerald-700 dark:text-emerald-300">
          {formatZhihui(balance)}
        </p>
      </div>

      {mallQ.isLoading ? (
        <div className="flex items-center justify-center py-12 text-muted-foreground">
          <Loading iconOnly size="md" className="mr-2 h-5 w-5 shrink-0" />
          <span>{t('loading')}</span>
        </div>
      ) : mallQ.error ? (
        <div className="rounded-lg bg-card p-3 text-center">
          <p className="mb-3 text-body text-muted-foreground">
            {toUserFriendlyMessage(mallQ.error)}
          </p>
          <Button variant="outline" size="sm" onClick={() => void mallQ.refetch()}>
            {tm('retry')}
          </Button>
        </div>
      ) : items.length === 0 ? (
        <div className="mx-auto flex max-w-sm flex-col items-center justify-center gap-2 rounded-xl py-8 text-center">
          <Gift className="h-8 w-8 shrink-0 text-muted-foreground opacity-40" />
          <p className="text-body text-muted-foreground">{tm('empty')}</p>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3 min-[640px]:grid-cols-3">
          {items.map((item) => {
            const pending = redeemQ.isPending && redeemQ.variables === item.id
            const disabled = pending || item.stock <= 0 || balance < item.pointsCost
            return (
              <Card key={item.id}>
                <CardContent className="min-[640px]:p-3 space-y-2 p-3">
                  <div className="flex h-20 items-center justify-center overflow-hidden rounded-lg bg-muted">
                    <Gift className="h-8 w-8 text-muted-foreground" />
                  </div>
                  <p className="line-clamp-2 text-body font-medium">{item.name}</p>
                  {item.description ? (
                    <p className="line-clamp-1 text-label text-muted-foreground">
                      {item.description}
                    </p>
                  ) : item.limitPerUser && item.limitPerUser > 0 ? (
                    <p className="line-clamp-1 text-label text-muted-foreground">
                      每人限兑 {item.limitPerUser} 件
                    </p>
                  ) : null}
                  <div className="flex items-center justify-between gap-2">
                    <p className="section-title-sm tabular-nums text-primary">
                      {formatZhihui(item.pointsCost)} 智汇值
                    </p>
                    <p className="shrink-0 text-label text-muted-foreground">
                      {tm('stock', { count: item.stock })}
                    </p>
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    className="w-full whitespace-nowrap"
                    disabled={disabled}
                    onClick={() => redeemQ.mutate(item.id)}
                  >
                    {pending ? <Loading iconOnly size="md" className="mr-2 h-4 w-4" /> : null}
                    {tm('redeem')}
                  </Button>
                </CardContent>
              </Card>
            )
          })}
        </div>
      )}

      <Card>
        <CardContent className="space-y-3 p-3">
          <p className="text-body font-medium">我的兑换记录</p>
          {ordersQ.isLoading ? (
            <div className="flex items-center gap-2 py-3 text-label text-muted-foreground">
              <Loading iconOnly size="md" className="h-4 w-4 shrink-0" />
              <span>{t('loading')}</span>
            </div>
          ) : (ordersQ.data?.list ?? []).length === 0 ? (
            <p className="py-2 text-label text-muted-foreground">还没有兑换记录</p>
          ) : (
            <div className="space-y-2">
              {(ordersQ.data?.list ?? []).map((order) => (
                <div
                  key={order.id}
                  className="flex items-start justify-between gap-3 rounded-lg bg-muted/30 px-3 py-2"
                >
                  <div className="min-w-0 space-y-0.5">
                    <p className="truncate text-label font-medium">
                      {order.productName ?? '商品已下架'}
                    </p>
                    <p className="text-label text-muted-foreground">
                      {formatDateTimeWithSeconds(order.createdAt, { locale: 'zh-CN' })} · 消耗{' '}
                      {formatZhihui(order.pointsCost)} 智汇值
                    </p>
                    {order.fulfillmentNote ? (
                      <p className="text-label text-muted-foreground">
                        处理说明：{order.fulfillmentNote}
                      </p>
                    ) : null}
                    {order.cancelReason ? (
                      <p className="text-label text-muted-foreground">
                        取消原因：{order.cancelReason}
                      </p>
                    ) : null}
                  </div>
                  <StatusPill className="shrink-0 rounded-md bg-muted px-2 py-0.5 text-label text-muted-foreground">
                    {ORDER_STATUS_LABEL[order.status] ?? '待处理'}
                  </StatusPill>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
