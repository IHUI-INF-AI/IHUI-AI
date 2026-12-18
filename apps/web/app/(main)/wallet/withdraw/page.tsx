// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useQuery } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { ArrowLeft } from 'lucide-react'
import { toast } from 'sonner'

import { fetchApi, apiOrThrow } from '@/lib/api'
import { AuthGatePrompt } from '@/components/common'
import { useAuthGate } from '@/hooks/use-auth-gate'
import { useTheme } from '@/hooks/use-theme'
import { WithdrawScreen as SharedWithdrawScreen } from '@ihui/rn-app/features/withdraw/WithdrawScreen'
import type { BankCardItem, TFunction, WithdrawBankCardOption } from '@ihui/types'

interface AvailableData {
  available: number
}

/**
 * 钱包提现页(第 3 批薄壳化):版面/方式选择/账户输入/记录入口全部由共享屏
 * `@ihui/rn-app/features/withdraw/WithdrawScreen`(react-native-web)输出,web 侧只保留
 *   ① 鉴权门 + 可提现余额查询;② 校验与提交(金额折分);③ next-intl 词表注入。
 */
export default function WithdrawPage() {
  const t = useTranslations('wallet')
  const td = useTranslations('distribution')
  const router = useRouter()
  const { resolvedTheme } = useTheme()
  const { allow } = useAuthGate()
  const [amount, setAmount] = React.useState('')
  const [method, setMethod] = React.useState('wechat')
  const [accountInfo, setAccountInfo] = React.useState('')
  const [bankCardId, setBankCardId] = React.useState('')
  const [submitting, setSubmitting] = React.useState(false)
  const [error, setError] = React.useState('')

  // 2026-09-30 登录态门
  const availableQ = useQuery({
    queryKey: ['zhihui-value', 'account', 'withdrawable'],
    queryFn: () => apiOrThrow<{ withdrawableCents: number }>('/api/zhihui-value/account'),
    enabled: allow,
  })
  // 后端可提现口径单位是「分」,共享屏按「元」渲染 ⇒ 折元后再传。
  const availableYuan = availableQ.data ? Math.floor(availableQ.data.withdrawableCents) / 100 : 0

  // 已绑定银行卡：只取掩码用于选择，完整卡号由服务端按 bankCardId 解密。
  const cardsQ = useQuery({
    queryKey: ['wallet', 'bank-cards', 'withdraw-options'],
    queryFn: () => apiOrThrow<BankCardItem[]>('/api/zhihui-value/bank-cards'),
    enabled: allow && method === 'bank',
  })
  const bankCards: WithdrawBankCardOption[] = React.useMemo(
    () =>
      (cardsQ.data ?? [])
        // 历史提现投影只有掩码、没有可被服务端解密的绑定 id；它们不能进选择列表，
        // 否则用户选中后提交会得到“未找到银行卡”。与 RN/小程序壳的过滤保持一致。
        .filter((card) => !card.readOnly)
        .map((card) => ({
          id: card.id,
          label: `${card.bankName || '银行卡'} ${card.number}`,
          isDefault: card.isDefault,
        })),
    [cardsQ.data],
  )

  const methods = [
    { id: 'wechat', label: t('methodWechat') },
    { id: 'alipay', label: t('methodAlipay') },
    { id: 'bank', label: t('methodBank') },
  ]

  const texts = {
    back: t('backToWallet'),
    title: t('withdrawTitle'),
    availableBalance: t('availableAmount'),
    amountLabel: t('withdrawAmount'),
    amountPlaceholder: td('withdrawAmountPlaceholder'),
    methodLabel: t('withdrawMethod'),
    accountLabel: t('withdrawAccount'),
    accountPlaceholder: t('withdrawAccount'),
    records: t('withdrawRecords'),
    submit: t('withdrawBtn'),
  }

  const onSubmit = async () => {
    const amt = Number(amount)
    if (!Number.isFinite(amt) || amt < 0.01) {
      setError(t('errAmountMin'))
      return
    }
    if (availableQ.data && amt > availableYuan) {
      setError(t('errAmountMax'))
      return
    }
    const usingBankCard = method === 'bank' && bankCardId.length > 0
    if (!usingBankCard && !accountInfo.trim()) {
      setError(t('errAccountRequired'))
      return
    }
    setError('')
    setSubmitting(true)
    try {
      const r = await fetchApi('/api/zhihui-value/withdraw', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          // 表单是「元」，后端 applyWithdrawal 全程按「分」运算（手续费 floor(amount*0.02)、
          // 余额冻结 token_quantity 都是分）⇒ 提交前必须折成分，否则提现 100 元只冻结 100 分。
          amount: Math.round(amt * 100),
          ...(usingBankCard
            ? { accountType: 'bank', bankCardId }
            : { accountType: method, account: accountInfo.trim() }),
        }),
      })
      if (r.success) {
        toast.success(t('withdrawSuccess'))
        router.push('/wallet/withdraw/records')
      } else {
        setError(r.error)
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : t('rechargeFailDesc'))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="px-4 py-4 mx-auto w-full max-w-md space-y-4">
      <Link
        href="/assets?tab=zhihui-value"
        className="inline-flex items-center gap-1.5 text-body text-muted-foreground transition-colors hover:text-foreground"
      >
        <ArrowLeft className="h-4 w-4" />
        {t('backToWallet')}
      </Link>

      <h1 className="page-title">{t('withdrawTitle')}</h1>

      {/* 2026-09-30 登录态门 */}
      {!allow ? (
        <AuthGatePrompt message="请先登录后申请提现" />
      ) : (
        <div className="overflow-hidden rounded-lg">
          <SharedWithdrawScreen
            t={t as unknown as TFunction}
            amount={amount}
            loading={availableQ.isLoading}
            error={error}
            success=""
            onAmountChange={setAmount}
            onSubmit={onSubmit}
            onBack={() => router.push('/assets?tab=zhihui-value')}
            colorScheme={resolvedTheme === 'dark' ? 'dark' : 'light'}
            balance={availableYuan}
            methods={methods}
            method={method}
            onMethodChange={(id) => {
              setMethod(id)
              if (id !== 'bank') setBankCardId('')
            }}
            accountInfo={accountInfo}
            onAccountInfoChange={setAccountInfo}
            bankCards={bankCards}
            selectedBankCardId={bankCardId}
            onSelectBankCard={(id) => {
              setBankCardId(id)
              setError('')
            }}
            onFillAll={() => setAmount(availableYuan > 0 ? availableYuan.toFixed(2) : '')}
            recordsLabel={t('withdrawRecords')}
            onRecords={() => router.push('/wallet/withdraw/records')}
            texts={texts}
            submitting={submitting}
          />
        </div>
      )}
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
