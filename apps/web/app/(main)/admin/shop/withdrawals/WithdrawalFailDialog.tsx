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

export function WithdrawalFailDialog(props: Props) {
  const {
    failOpen,
    setFailOpen,
    failForm,
    failReason,
    setFailReason,
    failReference,
    setFailReference,
    failErr,
    submitFail,
    failMut,
    closeFail,
  } = props

  const t = useTranslations('admin.shop')

  return (
    <Dialog open={failOpen} onOpenChange={(o) => (o ? setFailOpen(true) : closeFail())}>
      <DialogContent>
        <form onSubmit={submitFail}>
          <DialogHeader>
            <DialogTitle>{t('withdrawals.detail.fail.title')}</DialogTitle>
            <DialogDescription>{t('withdrawals.detail.fail.description')}</DialogDescription>
          </DialogHeader>
          {failErr && (
            <div className="rounded-md bg-destructive/10 px-3 py-2 text-body text-destructive">
              {failErr}
            </div>
          )}
          {failForm && (
            <div className="space-y-3 py-2">
              <div className="rounded-md bg-muted/40 px-3 py-2 text-body">
                <div className="font-medium">{failForm.user ?? failForm.userName ?? '-'}</div>
                <div className="mt-0.5 text-label text-muted-foreground">
                  ¥{(failForm.amount / 100).toFixed(2)} ·{' '}
                  {t(CHANNEL_LABEL[failForm.channel] ?? '')} · {failForm.account}
                </div>
              </div>
              <div className="space-y-2">
                <Label htmlFor="withdrawal-fail-reason">
                  {t('withdrawals.detail.fail.reason')}
                </Label>
                <Input
                  id="withdrawal-fail-reason"
                  value={failReason}
                  onChange={(e) => setFailReason(e.target.value)}
                  placeholder={t('withdrawals.detail.fail.reasonPlaceholder')}
                  maxLength={200}
                  autoFocus
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="withdrawal-fail-reference">
                  {t('withdrawals.detail.fail.returnReference')}
                </Label>
                <Input
                  id="withdrawal-fail-reference"
                  value={failReference}
                  onChange={(e) => setFailReference(e.target.value)}
                  placeholder={t('withdrawals.detail.fail.returnReferencePlaceholder')}
                  maxLength={64}
                />
                <p className="text-label text-muted-foreground">
                  {t('withdrawals.detail.fail.returnReferenceHint')}
                </p>
              </div>
              <p className="text-label text-muted-foreground">
                {t('withdrawals.detail.fail.warning')}
              </p>
            </div>
          )}
          <DialogFooter className="gap-2 min-[640px]:flex-nowrap">
            <Button type="button" variant="outline" onClick={closeFail} className="shrink-0">
              <span className="whitespace-nowrap">{t('withdrawals.detail.dialog.cancel')}</span>
            </Button>
            <Button
              type="submit"
              variant="destructive"
              disabled={failMut.isPending}
              className="shrink-0"
            >
              {failMut.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
              <span className="whitespace-nowrap">{t('withdrawals.detail.fail.confirm')}</span>
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
