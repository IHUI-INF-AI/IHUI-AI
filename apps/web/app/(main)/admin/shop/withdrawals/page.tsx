// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { Wallet } from 'lucide-react'
import { useTranslations } from 'next-intl'

import { cn } from '@/lib/utils'

import { useWithdrawalDetail } from './useWithdrawalDetail'
import { useWithdrawalFlow } from './useWithdrawalFlow'
import { useWithdrawalConflicts } from './useWithdrawalConflicts'
import { WithdrawalDetailTable } from './WithdrawalDetailTable'
import { WithdrawalDetailDialog } from './WithdrawalDetailDialog'
import { WithdrawalReviewDialog } from './WithdrawalReviewDialog'
import { WithdrawalCompleteDialog } from './WithdrawalCompleteDialog'
import { WithdrawalFailDialog } from './WithdrawalFailDialog'
import { WithdrawalFlowTable } from './WithdrawalFlowTable'
import { WithdrawalFlowDialog } from './WithdrawalFlowDialog'
import { WithdrawalConflictTable } from './WithdrawalConflictTable'
import { BackButton } from '@/components/common'

export default function AdminShopWithdrawalsPage() {
  const t = useTranslations('admin.shop')
  const [tab, setTab] = React.useState<'detail' | 'flow' | 'conflict'>('detail')
  const detail = useWithdrawalDetail(tab === 'detail', t)
  const flow = useWithdrawalFlow(tab === 'flow', t)
  const conflict = useWithdrawalConflicts(tab === 'conflict', t)

  const tabCls = (active: boolean) =>
    cn(
      'rounded-md px-3 py-1.5 text-sm font-medium transition-colors',
      active
        ? 'bg-background text-foreground shadow-elevation-sm'
        : 'text-muted-foreground hover:text-foreground',
    )

  return (
    <div className="space-y-4 px-4 py-4">
      <BackButton />
      <div>
        <h1 className="flex items-center gap-2 text-display font-bold tracking-tight">
          <Wallet className="h-6 w-6 text-primary" />
          {t('withdrawals.title')}
        </h1>
        <p className="mt-1 text-body text-muted-foreground">{t('withdrawals.subtitle')}</p>
      </div>

      <div className="flex w-fit gap-1 rounded-lg border bg-muted/30 p-1">
        <button onClick={() => setTab('detail')} className={tabCls(tab === 'detail')}>
          {t('withdrawals.tabDetail')}
        </button>
        <button onClick={() => setTab('flow')} className={tabCls(tab === 'flow')}>
          {t('withdrawals.tabFlow')}
        </button>
        <button onClick={() => setTab('conflict')} className={tabCls(tab === 'conflict')}>
          {t('withdrawals.tabConflict')}
        </button>
      </div>

      {tab === 'detail' && (
        <>
          <WithdrawalDetailTable {...detail} />
          <WithdrawalDetailDialog {...detail} />
          <WithdrawalReviewDialog {...detail} />
          <WithdrawalCompleteDialog {...detail} />
          <WithdrawalFailDialog {...detail} />
        </>
      )}

      {tab === 'flow' && (
        <>
          <WithdrawalFlowTable {...flow} />
          <WithdrawalFlowDialog {...flow} />
        </>
      )}

      {tab === 'conflict' && <WithdrawalConflictTable {...conflict} />}

      <detail.ConfirmDialogRenderer />
      <flow.ConfirmDialogRenderer />
      <conflict.ConfirmDialogRenderer />
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
