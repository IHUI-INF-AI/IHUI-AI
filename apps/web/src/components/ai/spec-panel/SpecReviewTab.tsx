// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// Spec 模式面板:评审标签页
import { CheckCircle, Square } from 'lucide-react'
import { Loading, Badge, Button, Input } from '@ihui/ui-react'
import { cn } from '@/lib/utils'
import type { SpecPanelApi } from './useSpecPanel'
import { STATUS_BADGE, STATUS_LABEL } from './constants'

export function SpecReviewTab({ p }: { p: SpecPanelApi }) {
  const { t } = p
  return (
    <div className="space-y-2">
      <div className="flex items-center gap-2">
        <span className="text-label text-muted-foreground">{t('currentStatusLabel')}</span>
        <Badge
          variant="outline"
          className={cn(
            'h-auto border-transparent hover:bg-transparent',
            cn(
              'rounded-md px-2 py-0.5 text-label font-medium',
              STATUS_BADGE[p.currentStatus] || STATUS_BADGE.draft,
            ),
          )}
        >
          {t(STATUS_LABEL[p.currentStatus] ?? p.currentStatus)}
        </Badge>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {(p.currentStatus === 'draft' || p.currentStatus === 'rejected') && (
          <Button
            type="button"
            onClick={p.handleSubmitReview}
            disabled={p.reviewLoading}
            className="flex shrink-0 whitespace-nowrap items-center gap-1 rounded-md bg-cta px-3 text-label font-medium text-cta-foreground hover:bg-cta/90 disabled:opacity-60"
            size="xs"
          >
            {p.reviewLoading ? (
              <Loading iconOnly size="md" className="h-3 w-3" />
            ) : (
              <CheckCircle className="h-3 w-3" />
            )}
            <span>{t('submitReview')}</span>
          </Button>
        )}
        {p.currentStatus === 'pending_review' && (
          <>
            <Button
              size="xs"
              variant="success"
              type="button"
              onClick={p.handleApprove}
              disabled={p.reviewLoading}
              className="flex shrink-0 whitespace-nowrap items-center gap-1 px-3 text-label font-medium disabled:opacity-60"
            >
              {p.reviewLoading ? (
                <Loading iconOnly size="md" className="h-3 w-3" />
              ) : (
                <CheckCircle className="h-3 w-3" />
              )}
              <span>{t('approve')}</span>
            </Button>
            <Button
              size="xs"
              variant="destructive"
              type="button"
              onClick={p.handleReject}
              disabled={p.reviewLoading}
              className="flex shrink-0 whitespace-nowrap items-center gap-1 rounded-md px-3 text-label font-medium disabled:opacity-60"
            >
              <Square className="h-3 w-3" />
              <span>{t('reject')}</span>
            </Button>
            <Input
              type="text"
              value={p.reviewComment}
              onChange={(e) => p.setReviewComment(e.target.value)}
              placeholder={t('rejectReasonPlaceholder')}
              className="h-7 flex-1 rounded-md border border-line-container bg-background px-2 text-label text-foreground placeholder:text-muted-foreground focus:border-line-focus focus:outline-none"
            />
          </>
        )}
        {(p.currentStatus === 'approved' || p.currentStatus === 'rejected') && (
          <p className="text-label text-muted-foreground">{t('reviewClosedHint')}</p>
        )}
      </div>
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
