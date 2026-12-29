// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { Wallet } from 'lucide-react'
import { useTranslations } from 'next-intl'

import { Button } from '@ihui/ui-react'
import { adminTabCls as tabCls } from '@/lib/admin-tab'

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
import { AdminPageContainer } from '@/components/common'
import { AdminPageHeading } from '@/components/admin/admin-page-heading'

export default function AdminShopWithdrawalsPage() {
  const t = useTranslations('admin.shop')
  const [tab, setTab] = React.useState<'detail' | 'flow' | 'conflict'>('detail')
  const detail = useWithdrawalDetail(tab === 'detail', t)
  const flow = useWithdrawalFlow(tab === 'flow', t)
  const conflict = useWithdrawalConflicts(tab === 'conflict', t)

  return (
    <AdminPageContainer>
      <AdminPageHeading
        icon={Wallet}
        titleClassName="flex items-center gap-2"
        title={t('withdrawals.title')}
        subtitle={t('withdrawals.subtitle')}
      />

      <div className="flex w-fit gap-1 rounded-lg bg-muted/30 p-1">
        <Button
          variant="bare"
          size="auto"
          onClick={() => setTab('detail')}
          className={tabCls(tab === 'detail')}
        >
          {t('withdrawals.tabDetail')}
        </Button>
        <Button
          variant="bare"
          size="auto"
          onClick={() => setTab('flow')}
          className={tabCls(tab === 'flow')}
        >
          {t('withdrawals.tabFlow')}
        </Button>
        <Button
          variant="bare"
          size="auto"
          onClick={() => setTab('conflict')}
          className={tabCls(tab === 'conflict')}
        >
          {t('withdrawals.tabConflict')}
        </Button>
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
    </AdminPageContainer>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
