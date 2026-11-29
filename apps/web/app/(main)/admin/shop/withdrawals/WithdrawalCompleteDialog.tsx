// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { Loader2 } from 'lucide-react'
import { useTranslations } from 'next-intl'

import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
  Button,
  Input,
  Label,
} from '@ihui/ui-react'

import { CHANNEL_LABEL } from './types'
import type { useWithdrawalDetail } from './useWithdrawalDetail'

type Props = ReturnType<typeof useWithdrawalDetail>

export function WithdrawalCompleteDialog(props: Props) {
  const {
    completeOpen,
    setCompleteOpen,
    completeForm,
    setCompleteForm,
    completeErr,
    submitComplete,
    completeMut,
    closeComplete,
  } = props

  const t = useTranslations('admin.shop')

  return (
    <Dialog
      open={completeOpen}
      onOpenChange={(o) => (o ? setCompleteOpen(true) : closeComplete())}
    >
      <DialogContent>
        <form onSubmit={submitComplete}>
          <DialogHeader>
            <DialogTitle>{t('withdrawals.detail.complete.title')}</DialogTitle>
            <DialogDescription>{t('withdrawals.detail.complete.description')}</DialogDescription>
          </DialogHeader>
          {completeErr && (
            <div className="rounded-md bg-destructive/10 px-3 py-2 text-body text-destructive">
              {completeErr}
            </div>
          )}
          {completeForm && (
            <div className="space-y-3 py-2">
              <div className="rounded-md bg-muted/40 px-3 py-2 text-body">
                <div className="font-medium">
                  {completeForm.user ?? completeForm.userName ?? '-'}
                </div>
                <div className="mt-0.5 text-label text-muted-foreground">
                  ¥{(completeForm.amount / 100).toFixed(2)} ·{' '}
                  {t(CHANNEL_LABEL[completeForm.channel] ?? '')} · {completeForm.account}
                </div>
              </div>
              <div className="space-y-2">
                <Label htmlFor="withdrawal-payment-no">
                  {t('withdrawals.detail.complete.receiptNo')}
                </Label>
                <Input
                  id="withdrawal-payment-no"
                  value={completeForm.paymentNo ?? ''}
                  onChange={(e) =>
                    setCompleteForm({ ...completeForm, paymentNo: e.target.value })
                  }
                  placeholder={t('withdrawals.detail.complete.receiptPlaceholder')}
                  maxLength={64}
                  autoFocus
                />
              </div>
              <p className="text-label text-muted-foreground">
                {t('withdrawals.detail.complete.warning')}
              </p>
            </div>
          )}
          <DialogFooter className="gap-2 min-[640px]:flex-nowrap">
            <Button type="button" variant="outline" onClick={closeComplete} className="shrink-0">
              <span className="whitespace-nowrap">{t('withdrawals.detail.dialog.cancel')}</span>
            </Button>
            <Button type="submit" disabled={completeMut.isPending} className="shrink-0">
              {completeMut.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
              <span className="whitespace-nowrap">
                {t('withdrawals.detail.complete.confirm')}
              </span>
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
