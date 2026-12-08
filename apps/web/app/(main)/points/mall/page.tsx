// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * 积分商城 —— 共享屏 PointsMallScreen 的 Web 承载器（2026-12-08 收编）。
 *
 * 版面/余额栏/商品卡/兑换按钮/库存/空态全部由共享屏
 * `@ihui/rn-app/features/points-mall/PointsMallScreen`（react-native-web）输出；
 * Web 只保留 ① 鉴权门；② `/points/redeem` 取数与兑换写端点；③ 词表与路由注入。
 * 数据面差异：Web 商品只有 image/pointsCost/cover，无 description/stock，按空串/0 占位。
 */

import * as React from 'react'
import { useRouter } from 'next/navigation'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'

import { PointsMallScreen } from '@ihui/rn-app/features/points-mall/PointsMallScreen'
import type { PointsMallItem } from '@ihui/types'

import { apiOrThrow } from '@/lib/api'
import { AuthGatePrompt } from '@/components/common'
import { useAuthGate } from '@/hooks/use-auth-gate'
import { useTheme } from '@/hooks/use-theme'

interface RedeemItem {
  id: string
  name: string
  points: number
  image: string | null
  pointsCost: number
  cover: string | null
}

interface MallData {
  list: RedeemItem[]
  total: number
  balance?: number
}

export default function PointsMallPage() {
  const t = useTranslations()
  const tGate = useTranslations('chatHistory')
  const router = useRouter()
  const qc = useQueryClient()
  const { allow } = useAuthGate()
  const { resolvedTheme } = useTheme()

  const mallQ = useQuery({
    queryKey: ['points', 'redeem'],
    queryFn: () => apiOrThrow<MallData>('/points/redeem'),
    enabled: allow,
  })

  const redeemQ = useMutation({
    mutationFn: (id: string) =>
      apiOrThrow<{ redeemed: number }>(`/points/redeem/${id}`, { method: 'POST' }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['points', 'redeem'] })
      void qc.invalidateQueries({ queryKey: ['points'] })
    },
  })

  const items = React.useMemo<PointsMallItem[]>(
    () =>
      (mallQ.data?.list ?? []).map((it) => ({
        id: it.id,
        name: it.name,
        description: '',
        pointsCost: it.pointsCost,
        stock: 0,
        cover: it.cover ?? it.image,
      })),
    [mallQ.data],
  )

  if (!allow) {
    return (
      <div className="mx-auto w-full max-w-3xl px-4 py-4">
        <AuthGatePrompt message={tGate('loginRequired')} />
      </div>
    )
  }

  return (
    <PointsMallScreen
      t={t}
      colorScheme={resolvedTheme === 'dark' ? 'dark' : 'light'}
      onBack={() => router.push('/points')}
      items={items}
      balance={mallQ.data?.balance ?? 0}
      redeemingId={redeemQ.isPending ? (redeemQ.variables ?? null) : null}
      loading={mallQ.isLoading}
      refreshing={mallQ.isRefetching}
      error={mallQ.error ? (mallQ.error as Error).message : ''}
      onRefresh={() => {
        void mallQ.refetch()
      }}
      onRedeem={(item) => redeemQ.mutate(item.id)}
    />
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
