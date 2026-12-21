// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { useTranslations } from 'next-intl'
import { Bell, Play, Plus, RefreshCw } from 'lucide-react'
import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@ihui/ui-react'
import { cn } from '@/lib/utils'
import { NewsAlertDeliveryRow } from './NewsAlertDeliveryRow'
import { NewsAlertRuleCard } from './NewsAlertRuleCard'
import { NewsAlertRuleForm } from './NewsAlertRuleForm'
import { useNewsAlertCenter } from './useNewsAlertCenter'

export function NewsAlertCenter() {
  const t = useTranslations('newsAlert')
  const tAiNews = useTranslations('aiNews')
  const {
    open,
    overview,
    loading,
    busy,
    status,
    editingId,
    formOpen,
    formInitial,
    enabledCount,
    externalCount,
    loadOverview,
    handleOpenChange,
    openCreateForm,
    openEditForm,
    closeForm,
    handleSubmit,
    handleToggle,
    handleDelete,
    handleScan,
    handleTest,
  } = useNewsAlertCenter()

  return (
    <>
      <button
        type="button"
        onClick={() => handleOpenChange(true)}
        aria-label={tAiNews('newsDeskTools.alertAria')}
        className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg px-2.5 text-body-sm font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
      >
        <Bell className="h-3.5 w-3.5" aria-hidden />
        <span className="hidden sm:inline">{tAiNews('newsDeskTools.alert')}</span>
      </button>
      <Dialog open={open} onOpenChange={handleOpenChange}>
        <DialogContent className="max-h-[86vh] max-w-3xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{t('title')}</DialogTitle>
            <DialogDescription>{t('desc')}</DialogDescription>
          </DialogHeader>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2 text-caption text-muted-foreground">
              <span className="rounded-lg bg-muted px-2 py-1">
                {t('statRules')}{' '}
                <strong className="font-semibold tabular-nums text-foreground">
                  {overview.rules.length}
                </strong>
                /{overview.limits.maxRules}
              </span>
              <span className="rounded-lg bg-muted px-2 py-1">
                {t('statRunning')}{' '}
                <strong className="font-semibold tabular-nums text-foreground">
                  {enabledCount}
                </strong>
              </span>
              <span className="rounded-lg bg-muted px-2 py-1">
                {t('statBot')}{' '}
                <strong className="font-semibold tabular-nums text-foreground">
                  {externalCount}
                </strong>
              </span>
              <span className="rounded-lg bg-muted px-2 py-1">
                {t('statDeliveries')}{' '}
                <strong className="font-semibold tabular-nums text-foreground">
                  {overview.deliveries.length}
                </strong>
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => void loadOverview()}
                disabled={loading || busy}
              >
                <RefreshCw className={cn('h-3.5 w-3.5', loading && 'animate-spin')} aria-hidden />
                {t('refresh')}
              </Button>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => void handleScan()}
                disabled={loading || busy || overview.rules.length === 0}
              >
                <Play className="h-3.5 w-3.5" aria-hidden />
                {t('scanAll')}
              </Button>
              <Button
                type="button"
                size="sm"
                onClick={openCreateForm}
                disabled={loading || busy || overview.rules.length >= overview.limits.maxRules}
              >
                <Plus className="h-3.5 w-3.5" aria-hidden />
                {t('newRule')}
              </Button>
            </div>
          </div>

          {status ? (
            <p
              role={status.tone === 'error' ? 'alert' : 'status'}
              className={cn(
                'rounded-lg px-3 py-2 text-caption',
                status.tone === 'error'
                  ? 'bg-destructive/10 text-destructive'
                  : 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300',
              )}
            >
              {status.text}
            </p>
          ) : null}

          {formOpen ? (
            <NewsAlertRuleForm
              key={editingId ?? 'new'}
              initial={formInitial}
              editingId={editingId}
              saving={busy}
              onCancel={closeForm}
              onSubmit={(input) => void handleSubmit(input)}
            />
          ) : null}

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <h3 className="text-title-sm font-semibold text-foreground">{t('myRules')}</h3>
              {loading ? <span className="text-caption text-muted-foreground">{t('loading')}</span> : null}
            </div>
            {overview.rules.length === 0 && !loading ? (
              <div className="rounded-xl bg-muted/60 p-4 text-body-sm text-muted-foreground">
                {t('emptyRules')}
              </div>
            ) : (
              <div className="space-y-2">
                {overview.rules.map((rule) => (
                  <NewsAlertRuleCard
                    key={rule.id}
                    rule={rule}
                    busy={busy}
                    onScan={() => void handleScan(rule.id)}
                    onTest={() => void handleTest(rule)}
                    onToggle={() => void handleToggle(rule)}
                    onEdit={() => openEditForm(rule)}
                    onDelete={() => void handleDelete(rule)}
                  />
                ))}
              </div>
            )}
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <h3 className="text-title-sm font-semibold text-foreground">{t('recentDeliveriesTitle')}</h3>
              <span className="text-caption text-muted-foreground">
                {t('keepRecent', { count: overview.deliveries.length })}
              </span>
            </div>
            {overview.deliveries.length === 0 ? (
              <div className="rounded-xl bg-muted/60 p-4 text-body-sm text-muted-foreground">
                {t('emptyDeliveries')}
              </div>
            ) : (
              <div className="space-y-2">
                {overview.deliveries.map((delivery) => (
                  <NewsAlertDeliveryRow key={delivery.id} delivery={delivery} />
                ))}
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
