// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { useCallback, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Check, Copy, Loader2, TrendingUp, Users } from 'lucide-react'

import { apiOrThrow } from '@/lib/api'
import { Button, Card, CardContent, CardHeader, CardTitle } from '@ihui/ui-react'
import { BackButton, AuthGatePrompt } from '@/components/common'
import { useAuthGate } from '@/hooks/use-auth-gate'
import { formatCnyCents } from '@/lib/display-currency'
import { AiAssistButton } from '@/components/ai/ai-assist'

interface CommissionRow {
  id: string
  referrerUserId: string
  buyerUserId: string
  orderNo: string | null
  productId: string | null
  paidCents: number
  commissionCents: number
  commissionBps: number
  status: string
  createdAt: string
}

interface CommissionSummary {
  pendingCents: number
  settledCents: number
  reversedCents: number
  pendingCount: number
  settledCount: number
  reversedCount: number
}

interface ReferralMe {
  code: string
  summary: CommissionSummary
  commissions: CommissionRow[]
}

const STATUS_LABEL: Record<string, string> = {
  pending: '待结算',
  settled: '已结算',
  reversed: '已冲销',
}

export default function ReferralPage() {
  const { ready, allow } = useAuthGate()
  const [copied, setCopied] = useState(false)
  const { data, isLoading } = useQuery({
    queryKey: ['vip-referral-me'],
    queryFn: () => apiOrThrow<ReferralMe>('/api/vip/referral/me'),
    enabled: allow,
  })

  const code = data?.code ?? ''
  const summary = data?.summary

  const copyCode = useCallback(async () => {
    if (!code) return
    try {
      await navigator.clipboard.writeText(code)
      setCopied(true)
      setTimeout(() => setCopied(false), 1600)
    } catch {
      setCopied(false)
    }
  }, [code])

  if (!ready) return null
  if (!allow) return <AuthGatePrompt message="请先登录后查看推广中心" />

  return (
    <div className="space-y-4 p-4">
      <div className="flex items-center gap-2">
        <BackButton />
        <h1 className="text-lg font-semibold">推广中心</h1>
      </div>

      {isLoading ? (
        <div className="font-[weight:inherit] flex items-center gap-2 text-body text-[var(--color-text-secondary)]">
          <Loader2 className="h-4 w-4 animate-spin" /> 正在加载
        </div>
      ) : (
        <>
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <Users className="h-4 w-4" /> 我的推广码
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="flex items-center gap-3">
                <span className="font-mono text-display font-semibold tracking-widest">{code}</span>
                <Button size="sm" variant="outline" onClick={copyCode}>
                  {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                <span>{copied ? '已复制' : '复制'}</span>
                </Button>
              </div>
              <p className="font-[weight:inherit] text-body text-[var(--color-text-secondary)]">
                把推广码发给朋友，对方下单时填写即可建立推广关系。订阅抽成百分十五、点数包百分十、服务类百分二十，只在对方的首笔付费订单上结算。
              </p>
            </CardContent>
          </Card>

          <div className="grid grid-cols-3 gap-3">
            <Card>
              <CardContent className="space-y-1 p-3">
                <div className="font-[weight:inherit] text-label text-[var(--color-text-secondary)]">待结算</div>
                <div className="text-lg font-semibold">{formatCnyCents(summary?.pendingCents ?? 0)}</div>
                <div className="font-[weight:inherit] text-label text-[var(--color-text-secondary)]">{summary?.pendingCount ?? 0} 笔</div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="space-y-1 p-3">
                <div className="font-[weight:inherit] text-label text-[var(--color-text-secondary)]">已结算</div>
                <div className="text-lg font-semibold text-green-600">{formatCnyCents(summary?.settledCents ?? 0)}</div>
                <div className="font-[weight:inherit] text-label text-[var(--color-text-secondary)]">{summary?.settledCount ?? 0} 笔</div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="space-y-1 p-3">
                <div className="font-[weight:inherit] text-label text-[var(--color-text-secondary)]">已冲销</div>
                <div className="text-lg font-semibold text-[var(--color-text-secondary)]">{formatCnyCents(summary?.reversedCents ?? 0)}</div>
                <div className="font-[weight:inherit] text-label text-[var(--color-text-secondary)]">{summary?.reversedCount ?? 0} 笔</div>
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <TrendingUp className="h-4 w-4" /> 佣金明细
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              {(data?.commissions ?? []).length === 0 ? (
                <div className="flex flex-col items-center gap-3 py-6">
                  <p className="font-[weight:inherit] text-center text-body text-[var(--color-text-secondary)]">
                    还没有佣金记录，先把推广码发出去
                  </p>
                  <AiAssistButton ctx={{ channel: 'list' }} />
                </div>
              ) : (
                (data?.commissions ?? []).map((row) => (
                  <div key={row.id} className="flex items-center justify-between rounded-lg border border-stroke-subtle px-3 py-2">
                    <div className="space-y-0.5">
                      <div className="text-body font-medium">{formatCnyCents(row.paidCents)} 成交</div>
                      <div className="font-[weight:inherit] text-label text-[var(--color-text-secondary)]">
                        {new Date(row.createdAt).toLocaleDateString()} · {row.status === 'pending' ? '待结算' : STATUS_LABEL[row.status] ?? row.status}
                      </div>
                    </div>
                    <div className="text-body font-semibold">+{formatCnyCents(row.commissionCents)}</div>
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </>
      )}
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
