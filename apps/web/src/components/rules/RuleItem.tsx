// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { RowDeleteButton } from '@/components/common/row-delete-button'
import { useTranslations } from 'next-intl'
import { BarChart3, FlaskConical, Pencil, X } from 'lucide-react'

import { cn } from '@/lib/utils'
import { matchTypeLabel, priorityVariant, scopeLabel, useRulesStore } from '@/stores/rules'
import type { Rule } from '@ihui/types'
import { Badge, Button } from '@ihui/ui-react'

interface RuleItemProps {
  rule: Rule
  index: number
  onEdit: () => void
  onDelete: () => Promise<unknown>
  onToggle: (enabled: boolean) => Promise<unknown>
  onShowDetail: () => void
}

function RuleItem({ rule, index, onEdit, onDelete, onToggle, onShowDetail }: RuleItemProps) {
  const t = useTranslations('rules')
  const tCommon = useTranslations('common')
  const [confirmDel, setConfirmDel] = React.useState(false)
  const { testDialogRule, openTestDialog } = useRulesStore()
  const isActive = testDialogRule?.id === rule.id
  const matchCount = (rule as Rule & { matchCount?: number }).matchCount ?? 0

  return (
    <div
      className={cn(
        'flex items-center gap-3 rounded-lg bg-card px-3 py-2.5 transition-colors',
        !rule.enabled && 'opacity-60',
        isActive && 'ring-1 ring-line-container',
      )}
    >
      <span className="font-[weight:inherit] w-6 shrink-0 text-right text-label text-muted-foreground">
        {index}
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <span className="truncate text-body font-medium">{rule.name}</span>
          {!rule.enabled && (
            <span className="rounded-md bg-muted px-1 text-size-badge text-muted-foreground">
              {t('disabled')}
            </span>
          )}
          {matchCount > 0 && (
            <span className="shrink-0 rounded-md bg-blue-500/10 px-1 text-size-badge text-blue-600">
              {t('hitCount', { n: matchCount })}
            </span>
          )}
        </div>
        {rule.description && (
          <p className="font-[weight:inherit] mt-0.5 truncate text-label text-muted-foreground">
            {rule.description}
          </p>
        )}
      </div>
      <Badge
        variant={priorityVariant(rule.priority)}
        className={cn(
          'shrink-0 px-2 py-1 text-size-badge',
          rule.priority >= 70 && 'border-transparent bg-green-500/10 text-green-600',
          rule.priority >= 30 &&
            rule.priority < 70 &&
            'border-transparent bg-yellow-500/10 text-yellow-600',
          rule.priority < 30 && 'border-transparent bg-muted text-muted-foreground',
        )}
      >
        P{rule.priority}
      </Badge>
      <span className="hidden shrink-0 rounded-md bg-muted px-1.5 py-0.5 text-size-badge text-muted-foreground min-[640px]:inline">
        {scopeLabel(rule.scope)}
      </span>
      <span className="hidden shrink-0 rounded-md bg-muted px-1.5 py-0.5 text-size-badge text-muted-foreground min-[768px]:inline">
        {matchTypeLabel(rule.matchType)}
      </span>
      <Button
        variant="bare"
        type="button"
        onClick={() => onToggle(!rule.enabled)}
        aria-label={rule.enabled ? t('disabled') : t('enabled')}
        className={cn(
          'h-auto',
          'shrink-0 rounded-md border border-line-container px-1.5 py-0.5 text-size-badge transition-colors',
          rule.enabled
            ? 'bg-green-500/10 text-green-600 hover:bg-green-500/20'
            : 'border-line-container bg-muted text-muted-foreground hover:bg-accent',
        )}
      >
        {rule.enabled ? t('enabled') : t('disabled')}
      </Button>
      <div className="flex shrink-0 items-center gap-0.5">
        <Button size="icon" onClick={onShowDetail} aria-label={t('detail')} variant="icon-muted">
          <BarChart3 />
        </Button>
        <Button
          size="icon"
          onClick={() => openTestDialog(rule)}
          aria-label={t('test')}
          variant="icon-muted"
        >
          <FlaskConical />
        </Button>
        <Button size="icon" onClick={onEdit} aria-label={t('edit')} variant="icon-muted">
          <Pencil />
        </Button>
        {confirmDel ? (
          <RowDeleteButton
            size="icon"
            onClick={async () => {
              await onDelete()
              setConfirmDel(false)
            }}
            aria-label={t('confirmDelete')}
            className="bg-destructive/10 text-destructive hover:bg-destructive/20 hover:text-destructive"
            variant="icon-muted"
            tone="default"
            iconClassName={null}
          />
        ) : (
          <RowDeleteButton
            size="icon"
            onClick={() => setConfirmDel(true)}
            aria-label={tCommon('delete')}
            className="hover:bg-destructive/10 hover:text-destructive"
            variant="icon-muted"
            tone="default"
            iconClassName={null}
          />
        )}
        {confirmDel && (
          <Button
            size="icon"
            onClick={() => setConfirmDel(false)}
            aria-label={t('cancelDelete')}
            variant="icon-muted"
          >
            <X />
          </Button>
        )}
      </div>
    </div>
  )
}

export { RuleItem }
export type { RuleItemProps }
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
