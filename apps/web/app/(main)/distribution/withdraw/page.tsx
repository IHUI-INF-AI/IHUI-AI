// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { useMutation, useQuery } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'

import { WithdrawScreen } from '@ihui/rn-app/pilot'

import { AuthGatePrompt } from '@/components/common'
import { useAuthGate } from '@/hooks/use-auth-gate'
import { useTheme } from '@/hooks/use-theme'
import { apiOrThrow, fetchApi } from '@/lib/api'
import { formatCnyCents } from '@/lib/display-currency'

/**
 * 分销提现(web 承载器):渲染体复用 WithdrawScreen。
 * 本文件只做:可用余额/汇总两个查询、提现申请 mutation、金额校验、Toast、登录态门、提交后跳记录页。
 * 共享屏 2026-12-06 补 stats / statsTitle / balanceText 三槽后,
 * Web 的三张汇总卡与千分位余额不再端内自绘;methods/bankCards 槽不注入即不渲染。
 */

interface AvailableData {
  available: number
}

interface WithdrawalSummaryData {
  totalWithdrawn: number
  pendingAmount: number
}

interface ApplyResult {
  id: string
  status: number
}

const fmtYuan = (cents: number) => formatCnyCents(cents, { digits: 2 })

export default function WithdrawPage() {
  const t = useTranslations('distribution')
  const tRoot = useTranslations()
  const router = useRouter()
  const [amount, setAmount] = React.useState('')
  // 2026-09-30 登录态门:未登录不发注定 401 的请求
  const { allow } = useAuthGate()
  const { resolvedTheme } = useTheme()

  const availableQ = useQuery({
    queryKey: ['distribution', 'withdrawal-available'],
    queryFn: () => apiOrThrow<AvailableData>('/api/finance/withdrawal/available'),
    enabled: allow,
  })
  const summaryQ = useQuery({
    queryKey: ['distribution', 'withdrawal-summary'],
    queryFn: () => apiOrThrow<WithdrawalSummaryData>('/api/finance/withdrawal/summary'),
    enabled: allow,
  })

  const applyMutation = useMutation({
    mutationFn: async (cents: number) => {
      const r = await fetchApi<ApplyResult>(`/api/finance/withdrawal/apply?amount=${cents}`, {
        method: 'POST',
      })
      if (!r.success) throw new Error(r.error)
      return r.data
    },
    onSuccess: () => {
      toast.success(t('withdrawSuccess'))
      void availableQ.refetch()
      void summaryQ.refetch()
      setAmount('')
      router.push('/distribution/withdraw/records')
    },
    onError: (err: Error) => {
      toast.error(err.message || t('withdrawFail'))
    },
  })

  const available = availableQ.data?.available ?? 0

  const onSubmit = () => {
    const yuan = parseFloat(amount)
    if (!Number.isFinite(yuan) || yuan <= 0) {
      toast.error(t('withdrawAmountInvalid'))
      return
    }
    const cents = Math.round(yuan * 100)
    if (cents > available) {
      toast.error(t('withdrawInsufficient'))
      return
    }
    applyMutation.mutate(cents)
  }

  const totalAmount = (summaryQ.data?.totalWithdrawn ?? 0) + (summaryQ.data?.pendingAmount ?? 0)
  const stats = [
    { label: t('totalWithdrawn'), value: fmtYuan(totalAmount) },
    { label: t('processingAmount'), value: fmtYuan(summaryQ.data?.pendingAmount ?? 0) },
    { label: t('completedAmount'), value: fmtYuan(summaryQ.data?.totalWithdrawn ?? 0) },
  ]

  if (!allow) {
    return (
      <div className="px-4 py-4">
        <AuthGatePrompt message="请先登录后查看提现" />
      </div>
    )
  }

  return (
    <div className="mx-auto w-full max-w-md px-4 py-3">
      <WithdrawScreen
        t={tRoot}
        amount={amount}
        onAmountChange={setAmount}
        balance={available}
        balanceText={fmtYuan(available)}
        loading={availableQ.isLoading}
        submitting={applyMutation.isPending}
        error={availableQ.error ? (availableQ.error as Error).message : ''}
        success=""
        onSubmit={onSubmit}
        onBack={() => router.push('/distribution')}
        stats={stats}
        statsTitle={t('withdrawSummary')}
        texts={{
          title: t('withdrawTitle'),
          availableBalance: t('availableAmount'),
          amountLabel: t('withdrawAmount'),
          amountPlaceholder: t('withdrawAmountPlaceholder'),
          submit: t('withdrawBtn'),
          // 原页没有手续费提示与提现记录入口(提交成功后自动跳记录页),传空串即不渲染
          feeHint: '',
          records: '',
        }}
        colorScheme={resolvedTheme === 'dark' ? 'dark' : 'light'}
      />
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
