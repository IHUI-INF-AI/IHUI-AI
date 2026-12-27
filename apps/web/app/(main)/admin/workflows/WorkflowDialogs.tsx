// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { Workflow, Zap } from 'lucide-react'
import { formatLocalDateTime } from '@/lib/date-utils'
import { useTranslations, useLocale } from 'next-intl'

import { cn } from '@/lib/utils'
import {
  Loading,
  Badge,
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
  Button,
} from '@ihui/ui-react'
import { STATUS_BADGE, STATUS_KEY, TRIGGER_KEY, stepName } from './helpers'
import type { WorkflowItem } from './types'

interface WorkflowViewDialogProps {
  item: WorkflowItem | null
  onClose: () => void
}

export function WorkflowViewDialog({ item, onClose }: WorkflowViewDialogProps) {
  const t = useTranslations('admin.workflows')
  const tc = useTranslations('common')
  const locale = useLocale()
  return (
    <Dialog
      open={item !== null}
      onOpenChange={(v) => {
        if (!v) onClose()
      }}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t('viewTitle')}</DialogTitle>
        </DialogHeader>
        {item ? (
          <div className="space-y-3 text-body">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-primary/10 text-primary">
                <Workflow className="h-4 w-4" />
              </div>
              <span className="font-medium">{item.name}</span>
              <Badge
                variant="outline"
                className={cn(
                  'h-auto border-transparent hover:bg-transparent',
                  cn(
                    'inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-label font-medium',
                    (STATUS_BADGE[item.isActive ? 'active' : 'draft'] ?? STATUS_BADGE.draft).cls,
                  ),
                )}
              >
                {t(STATUS_KEY[item.isActive ? 'active' : 'draft'] ?? 'status_unknown')}
              </Badge>
            </div>
            {item.description ? <p className="text-muted-foreground">{item.description}</p> : null}
            <div className="flex items-center gap-2 text-label text-muted-foreground">
              <Zap className="h-3 w-3" />
              {t(TRIGGER_KEY[item.triggerType] ?? 'trigger_unknown')}
              <span className="mx-1">·</span>
              {formatLocalDateTime(item.createdAt, locale)}
            </div>
            {Array.isArray(item.steps) && item.steps.length > 0 ? (
              <div className="rounded-md p-3">
                <div className="mb-2 text-label font-medium uppercase text-muted-foreground">
                  {t('steps')}
                </div>
                <ol className="ml-4 list-decimal space-y-1">
                  {item.steps.map((s, i) => (
                    <li key={`step-${i}`} className="text-body">
                      {stepName(s)}
                    </li>
                  ))}
                </ol>
              </div>
            ) : null}
          </div>
        ) : null}
        <DialogFooter>
          <Button type="button" variant="tertiary" onClick={onClose}>
            {tc('cancel')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

interface WorkflowDeleteDialogProps {
  delId: string | null
  isPending: boolean
  onClose: () => void
  onConfirm: () => void
}

export function WorkflowDeleteDialog({
  delId,
  isPending,
  onClose,
  onConfirm,
}: WorkflowDeleteDialogProps) {
  const t = useTranslations('admin.workflows')
  const tc = useTranslations('common')

  return (
    <Dialog
      open={delId !== null}
      onOpenChange={(v) => {
        if (!v) onClose()
      }}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t('deleteTitle')}</DialogTitle>
          <DialogDescription>{t('deleteConfirm')}</DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button type="button" variant="tertiary" onClick={onClose} disabled={isPending}>
            {tc('cancel')}
          </Button>
          <Button type="button" variant="destructive" disabled={isPending} onClick={onConfirm}>
            {isPending ? <Loading iconOnly size="md" className="mr-1.5 h-4 w-4" /> : null}
            {tc('delete')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
