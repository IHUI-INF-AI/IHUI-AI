// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { useRef } from 'react'
import { Loader2, Sparkles, Upload } from 'lucide-react'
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
    failAiLoading,
    failAiResult,
    failAiErr,
    analyzeFailReceipt,
    submitFail,
    failMut,
    closeFail,
  } = props

  const t = useTranslations('admin.shop')
  const fileInputRef = useRef<HTMLInputElement>(null)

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
                  ¥{(failForm.amount / 100).toFixed(2)} · {t(CHANNEL_LABEL[failForm.channel] ?? '')}{' '}
                  · {failForm.account}
                </div>
              </div>
              <div className="rounded-md border border-dashed border-stroke-default bg-muted/20 p-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 space-y-0.5">
                    <p className="flex items-center gap-1.5 text-body font-medium">
                      <Sparkles className="h-3.5 w-3.5 text-primary" />
                      {t('withdrawals.detail.fail.aiTitle')}
                    </p>
                    <p className="text-label text-muted-foreground">
                      {t('withdrawals.detail.fail.aiUploadHint')}
                    </p>
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="shrink-0"
                    disabled={failAiLoading || failMut.isPending}
                    onClick={() => fileInputRef.current?.click()}
                  >
                    {failAiLoading ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Upload className="h-4 w-4" />
                    )}
                    <span className="whitespace-nowrap">
                      {failAiLoading
                        ? t('withdrawals.detail.fail.aiAnalyzing')
                        : t('withdrawals.detail.fail.aiUpload')}
                    </span>
                  </Button>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0]
                      if (file) void analyzeFailReceipt(file)
                      e.currentTarget.value = ''
                    }}
                  />
                </div>
                {failAiErr && <p className="mt-2 text-label text-destructive">{failAiErr}</p>}
                {failAiResult && (
                  <div className="mt-2 space-y-1 text-label">
                    <p className="text-body">
                      {failAiResult.extraction.returnReference
                        ? t('withdrawals.detail.fail.aiSuccess', {
                            reference: failAiResult.extraction.returnReference,
                            amount:
                              failAiResult.extraction.amount === null
                                ? '-'
                                : failAiResult.extraction.amount.toFixed(2),
                            confidence: failAiResult.extraction.confidence,
                          })
                        : t('withdrawals.detail.fail.aiNoReference')}
                    </p>
                    {failAiResult.extraction.refundedAt && (
                      <p className="text-muted-foreground">
                        {t('withdrawals.detail.fail.aiRefundedAt', {
                          time: failAiResult.extraction.refundedAt,
                        })}
                      </p>
                    )}
                    {failAiResult.checks.duplicate && (
                      <p className="text-destructive">
                        {t('withdrawals.detail.fail.aiDuplicate', {
                          outBillNo:
                            failAiResult.checks.duplicateOutBillNo ??
                            failAiResult.checks.duplicateFlowId ??
                            '-',
                        })}
                      </p>
                    )}
                    {failAiResult.checks.amountMatches === false && (
                      <p className="text-amber-600">
                        {t('withdrawals.detail.fail.aiAmountMismatch', {
                          amount:
                            failAiResult.extraction.amount === null
                              ? '-'
                              : failAiResult.extraction.amount.toFixed(2),
                          expected: (failAiResult.checks.expectedAmountCents / 100).toFixed(2),
                        })}
                      </p>
                    )}
                    {failAiResult.checks.amountMatches === true && (
                      <p className="text-emerald-600">
                        {t('withdrawals.detail.fail.aiAmountMatched')}
                      </p>
                    )}
                    {failAiResult.checks.confidenceLow && (
                      <p className="text-amber-600">
                        {t('withdrawals.detail.fail.aiConfidenceLow')}
                      </p>
                    )}
                    {failAiResult.extraction.model && (
                      <p className="text-muted-foreground">
                        {t('withdrawals.detail.fail.aiModel', {
                          model: failAiResult.extraction.model,
                        })}
                      </p>
                    )}
                  </div>
                )}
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
