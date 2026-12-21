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
  const t = useTranslations('aiNews')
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
        aria-label={t('newsDeskTools.alertAria')}
        className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg px-2.5 text-body-sm font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
      >
        <Bell className="h-3.5 w-3.5" aria-hidden />
        <span className="hidden sm:inline">{t('newsDeskTools.alert')}</span>
      </button>
      <Dialog open={open} onOpenChange={handleOpenChange}>
        <DialogContent className="max-h-[86vh] max-w-3xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle>情报提醒中心</DialogTitle>
            <DialogDescription>
              按主题与关键词订阅 AI 情报，命中后写入站内提醒，并可同步推送到飞书 /
              钉钉机器人；规则与记录跟随账号跨端同步。
            </DialogDescription>
          </DialogHeader>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2 text-caption text-muted-foreground">
              <span className="rounded-lg bg-muted px-2 py-1">
                规则{' '}
                <strong className="font-semibold tabular-nums text-foreground">
                  {overview.rules.length}
                </strong>
                /{overview.limits.maxRules}
              </span>
              <span className="rounded-lg bg-muted px-2 py-1">
                运行中{' '}
                <strong className="font-semibold tabular-nums text-foreground">
                  {enabledCount}
                </strong>
              </span>
              <span className="rounded-lg bg-muted px-2 py-1">
                机器人推送{' '}
                <strong className="font-semibold tabular-nums text-foreground">
                  {externalCount}
                </strong>
              </span>
              <span className="rounded-lg bg-muted px-2 py-1">
                最近投递{' '}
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
                刷新
              </Button>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => void handleScan()}
                disabled={loading || busy || overview.rules.length === 0}
              >
                <Play className="h-3.5 w-3.5" aria-hidden />
                立即扫描全部
              </Button>
              <Button
                type="button"
                size="sm"
                onClick={openCreateForm}
                disabled={loading || busy || overview.rules.length >= overview.limits.maxRules}
              >
                <Plus className="h-3.5 w-3.5" aria-hidden />
                新建规则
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
              <h3 className="text-title-sm font-semibold text-foreground">我的提醒规则</h3>
              {loading ? <span className="text-caption text-muted-foreground">加载中…</span> : null}
            </div>
            {overview.rules.length === 0 && !loading ? (
              <div className="rounded-xl bg-muted/60 p-4 text-body-sm text-muted-foreground">
                还没有提醒规则。可以先创建一条「AI 编码动态」：主题选「AI
                编码」，关键词填「Claude，Codex」，保存后点「立即扫描」就能看到命中结果。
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
              <h3 className="text-title-sm font-semibold text-foreground">最近投递记录</h3>
              <span className="text-caption text-muted-foreground">
                保留最近 {overview.deliveries.length} 条
              </span>
            </div>
            {overview.deliveries.length === 0 ? (
              <div className="rounded-xl bg-muted/60 p-4 text-body-sm text-muted-foreground">
                暂无投递记录。规则命中后会写入站内提醒，并在这里显示每个渠道的送达结果。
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
