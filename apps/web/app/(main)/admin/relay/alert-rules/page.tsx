// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * 告警规则引擎管理页(2026-09-16 立,PROJECT_PLAN 4-2 条目 47)。
 *
 * 三区块:规则列表(启停/删除/编辑)+ 新建/编辑 Dialog + 最近告警事件流。
 * 数据源 /api/admin/relay/alert-rules*(后端 6 端点已就绪,commit 6cc5a811c4d)。
 * 交互:立即评估返回 evaluated/triggered/skipped 并 toast;启用 Switch 即时 PATCH。
 */
import { useTranslations } from 'next-intl'
import { toUserFriendlyMessage } from '@ihui/shared/utils'
import { formatDate } from '@/lib/date-utils'
import { makeOpenFormHandler, openEditFormDialog } from '@/lib/form-dialog'
import { unwrapApiResult } from '@/lib/api-result'
import { RowDeleteButton } from '@/components/common/row-delete-button'
import * as React from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from '@/components/common/Toaster'
import { BellRing, Loader2, Plus, RefreshCw } from 'lucide-react'

import {
  Button,
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Input,
  Label,
  Loader2 as LoaderIcon,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Switch,
} from '@ihui/ui-react'
import { fetchApi } from '@/lib/api'
import { useRelayOpsWs } from '@/hooks/use-relay-ops-ws'
import { TruncatedText, AdminPageContainer } from '@/components/common'
import { AdminPageHeading } from '@/components/admin/admin-page-heading'
import { DataTable, type Column } from '@/components/data/DataTable'
import { useConfirm } from '@/hooks/use-confirm'
import { finishMutationSave } from '@/lib/mutation-feedback'

interface AlertRule {
  id: string
  name: string
  metric: string
  comparison: string
  threshold: string
  cooldownMinutes: number
  enabled: boolean
  remark: string | null
}

interface AlertEvent {
  id: string
  ruleName: string
  metric: string
  observedValue: string
  threshold: string
  message: string
  pushStatus: string
  createdAt: string
}

const METRIC_LABEL_KEY: Record<string, string> = {
  error_rate_1h: 'mErrorRate',
  avg_latency_1h: 'mAvgLatency',
  failed_calls_24h: 'mFailedCalls',
  low_balance_keys: 'mLowBalanceKeys',
  relay_key_pool_schedulable: 'mKeyPoolSchedulable',
  relay_account_schedulable: 'mAccountSchedulable',
  relay_account_zero_providers: 'mAccountZeroProviders',
  relay_account_max_failures: 'mAccountMaxFailures',
  unknown_cost_calls_24h: 'mUnknownCostCalls',
  negative_models_24h: 'mNegativeModels',
  refunded_calls_24h: 'mRefundedCalls',
  unpriced_models_24h: 'mUnpricedModels',
}

const METRIC_OPTIONS = Object.entries(METRIC_LABEL_KEY).map(([value, labelKey]) => ({ value, labelKey }))

const emptyForm = {
  name: '',
  metric: 'error_rate_1h',
  comparison: 'gt',
  threshold: '1',
  cooldownMinutes: 30,
  enabled: true,
}

export default function AlertRulesPage() {
  const translate = useTranslations('admin.alertRules')
  const { confirm, ConfirmDialogRenderer } = useConfirm()
  const qc = useQueryClient()
  const { snapshot, refresh } = useRelayOpsWs()
  const [dialogOpen, setDialogOpen] = React.useState(false)
  const [editing, setEditing] = React.useState<AlertRule | null>(null)
  const [form, setForm] = React.useState(emptyForm)

  const rulesQ = useQuery({
    queryKey: ['admin', 'relay', 'alert-rules'],
    queryFn: async () => {
      const r = await fetchApi<{ list: AlertRule[]; total: number }>('/api/admin/relay/alert-rules')
      if (!r.success) throw new Error(r.error)
      return r.data.list
    },
  })
  const eventsQ = useQuery({
    queryKey: ['admin', 'relay', 'alert-events'],
    queryFn: async () => {
      const r = await fetchApi<{ events: AlertEvent[] }>('/api/admin/relay/alert-rules/events')
      if (!r.success) throw new Error(r.error)
      return r.data.events
    },
  })

  const invalidate = () => {
    void qc.invalidateQueries({ queryKey: ['admin', 'relay', 'alert-rules'] })
    void qc.invalidateQueries({ queryKey: ['admin', 'relay', 'alert-events'] })
    // WS 在线时让服务端立即推一帧新快照,消除下一周期(≤15s)内陈旧帧覆盖
    refresh()
  }

  // #58 WS 实时化:服务端 15s 推快照(规则+事件),形状与 REST 一致,直接热替换;
  // WS 断连时页面仍可通过刷新按钮/失效重取获得数据(本页无固定轮询,维持原语义)。
  React.useEffect(() => {
    if (!snapshot) return
    if (snapshot.alerts.rules.length > 0) {
      qc.setQueryData(['admin', 'relay', 'alert-rules'], snapshot.alerts.rules)
    }
    if (snapshot.alerts.events.length > 0) {
      qc.setQueryData(['admin', 'relay', 'alert-events'], snapshot.alerts.events)
    }
  }, [qc, snapshot])

  const saveMut = useMutation({
    mutationFn: async () => {
      const body = {
        name: form.name,
        metric: form.metric,
        comparison: form.comparison,
        threshold: Number(form.threshold),
        cooldownMinutes: form.cooldownMinutes,
        enabled: form.enabled,
      }
      const r = editing
        ? await fetchApi(`/api/admin/relay/alert-rules/${editing.id}`, {
            method: 'PATCH',
            body: JSON.stringify(body),
          })
        : await fetchApi('/api/admin/relay/alert-rules', {
            method: 'POST',
            body: JSON.stringify(body),
          })
      return unwrapApiResult(r)
    },
    onSuccess: () =>
      finishMutationSave({
        invalidate,
        close: () => setDialogOpen(false),
        edited: Boolean(editing),
        toast,
        updatedText: translate('updated'),
        createdText: translate('created'),
      }),
    onError: (e: Error) => toast.error(toUserFriendlyMessage(e)),
  })

  const deleteMut = useMutation({
    mutationFn: async (id: string) => {
      const r = await fetchApi(`/api/admin/relay/alert-rules/${id}`, { method: 'DELETE' })
      return unwrapApiResult(r)
    },
    onSuccess: () => {
      invalidate()
      toast.success(translate('deleted'))
    },
    onError: (e: Error) => toast.error(toUserFriendlyMessage(e)),
  })

  const toggleMut = useMutation({
    mutationFn: async (p: { id: string; enabled: boolean }) => {
      const r = await fetchApi(`/api/admin/relay/alert-rules/${p.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ enabled: p.enabled }),
      })
      return unwrapApiResult(r)
    },
    onSuccess: () => invalidate(),
    onError: (e: Error) => toast.error(toUserFriendlyMessage(e)),
  })

  const evaluateMut = useMutation({
    mutationFn: async () => {
      const r = await fetchApi<{ evaluated: number; triggered: number; skippedCooldown: number }>(
        '/api/admin/relay/alert-rules/evaluate',
        { method: 'POST' },
      )
      return unwrapApiResult(r)
    },
    onSuccess: (d) => {
      invalidate()
      toast.success(
        translate('evaluated', { evaluated: d.evaluated, triggered: d.triggered, skipped: d.skippedCooldown }),
      )
    },
    onError: (e: Error) => toast.error(toUserFriendlyMessage(e)),
  })

  const openCreate = makeOpenFormHandler({
    setEditing,
    setForm,
    form: emptyForm,
    setOpen: setDialogOpen,
  })
  const openEdit = (rule: AlertRule) => {
    openEditFormDialog({
      item: rule,
      toForm: (rule) => ({
        name: rule.name,
        metric: rule.metric,
        comparison: rule.comparison,
        threshold: String(Number(rule.threshold)),
        cooldownMinutes: rule.cooldownMinutes,
        enabled: rule.enabled,
      }),
      setEditing,
      setForm,
      setOpen: setDialogOpen,
    })
  }

  const busy = saveMut.isPending || deleteMut.isPending || toggleMut.isPending

  const ruleColumns: Column<AlertRule>[] = [
    { key: 'name', title: translate('colRuleName'), render: (rule) => <TruncatedText value={rule.name} /> },
    { key: 'metric', title: translate('colMetric'), render: (rule) => METRIC_LABEL_KEY[rule.metric] ? translate(METRIC_LABEL_KEY[rule.metric]!) : rule.metric },
    {
      key: 'condition',
      title: translate('colCondition'),
      render: (rule) => (
        <span className="tabular-nums">
          {rule.comparison === 'gt' ? '>' : '<'} {Number(rule.threshold)}
        </span>
      ),
    },
    {
      key: 'cooldown',
      title: translate('colCooldown'),
      render: (rule) => <span className="tabular-nums">{translate('cooldownMinutes', { count: rule.cooldownMinutes })}</span>,
    },
    {
      key: 'enabled',
      title: translate('colEnabled'),
      render: (rule) => (
        <Switch
          checked={rule.enabled}
          onCheckedChange={(v) => toggleMut.mutate({ id: rule.id, enabled: v })}
          disabled={busy}
          aria-label={translate('enableAria', { name: rule.name })}
        />
      ),
    },
    {
      key: 'action',
      title: translate('colActions'),
      render: (rule) => (
        <div className="flex gap-1">
          <Button size="xs" variant="outline" onClick={() => openEdit(rule)}>
            <span>{translate('edit')}</span>
          </Button>
          <RowDeleteButton
            size="xs"
            variant="outline"
            disabled={busy}
            onClick={() => {
              void confirm({
                title: translate('confirmDeleteTitle'),
                description: translate('confirmDeleteDesc', { name: rule.name }),
                variant: 'destructive',
              }).then((ok) => {
                if (ok) deleteMut.mutate(rule.id)
              })
            }}
            tone="default"
            iconClassName="h-3 w-3"
            iconProps={{ 'aria-hidden': true }}
          />
        </div>
      ),
    },
  ]

  const eventColumns: Column<AlertEvent>[] = [
    {
      key: 'ruleName',
      title: translate('colRule'),
      render: (ev) => <span className="font-medium">{ev.ruleName}</span>,
    },
    { key: 'message', title: translate('colMessage'), render: (ev) => <TruncatedText value={ev.message} /> },
    {
      key: 'observed',
      title: translate('colObserved'),
      render: (ev) => (
        <span className="tabular-nums">
          {Number(ev.observedValue)} / {Number(ev.threshold)}
        </span>
      ),
    },
    { key: 'pushStatus', title: translate('colPush'), render: (ev) => ev.pushStatus },
    {
      key: 'createdAt',
      title: translate('colTime'),
      render: (ev) => (
        <span className="text-muted-foreground">{formatDate(new Date(ev.createdAt))}</span>
      ),
    },
  ]

  return (
    <AdminPageContainer>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <AdminPageHeading
          icon={BellRing}
          iconClassName="h-5 w-5"
          iconAriaHidden
          titleClassName="flex items-center gap-2"
          title={translate('title')}
          subtitle={translate('subtitle')}
        />
        <div className="flex gap-2">
          <Button
            size="sm"
            variant="outline"
            onClick={() => evaluateMut.mutate()}
            disabled={evaluateMut.isPending}
          >
            {evaluateMut.isPending ? (
              <LoaderIcon className="h-4 w-4 animate-spin" aria-hidden />
            ) : (
              <RefreshCw className="h-4 w-4" aria-hidden />
            )}
            <span>{translate('evaluateNow')}</span>
          </Button>
          <Button size="sm" onClick={openCreate}>
            <Plus className="h-4 w-4" aria-hidden />
            <span>{translate('newRule')}</span>
          </Button>
        </div>
      </div>

      <DataTable
        columns={ruleColumns}
        data={rulesQ.data ?? []}
        rowKey={(rule) => rule.id}
        loading={rulesQ.isLoading}
        loadingRows={6}
        emptyState={
          <span className="text-muted-foreground">{translate('noRules')}</span>
        }
      />

      <h2 className="pt-2 text-base font-medium">{translate('recentEvents')}</h2>
      <DataTable
        columns={eventColumns}
        data={eventsQ.data ?? []}
        rowKey={(ev) => ev.id}
        loading={eventsQ.isLoading}
        loadingRows={4}
        emptyState={<span className="text-muted-foreground">{translate('noEvents')}</span>}
      />

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editing ? translate('editTitle') : translate('createTitle')}</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label htmlFor="alert-name">{translate('nameLabel')}</Label>
              <Input
                id="alert-name"
                value={form.name}
                onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                placeholder={translate('namePlaceholder')}
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>{translate('metricLabel')}</Label>
                <Select
                  value={form.metric}
                  onValueChange={(v) => setForm((f) => ({ ...f, metric: v }))}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {METRIC_OPTIONS.map((o) => (
                      <SelectItem key={o.value} value={o.value}>
                        {translate(o.labelKey)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>{translate('conditionLabel')}</Label>
                <Select
                  value={form.comparison}
                  onValueChange={(v) => setForm((f) => ({ ...f, comparison: v }))}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="gt">{translate('gt')}</SelectItem>
                    <SelectItem value="lt">{translate('lt')}</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="alert-threshold">{translate('thresholdLabel')}</Label>
                <Input
                  id="alert-threshold"
                  inputMode="decimal"
                  value={form.threshold}
                  onChange={(e) => setForm((f) => ({ ...f, threshold: e.target.value }))}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="alert-cooldown">{translate('cooldownLabel')}</Label>
                <Input
                  id="alert-cooldown"
                  inputMode="numeric"
                  value={String(form.cooldownMinutes)}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, cooldownMinutes: Number(e.target.value) || 0 }))
                  }
                />
              </div>
            </div>
            <div className="flex items-center justify-between">
              <Label htmlFor="alert-enabled">{translate('enabledLabel')}</Label>
              <Switch
                id="alert-enabled"
                checked={form.enabled}
                onCheckedChange={(v) => setForm((f) => ({ ...f, enabled: v }))}
              />
            </div>
          </div>
          <DialogFooter>
            <Button
              variant="tertiary"
              onClick={() => setDialogOpen(false)}
              disabled={saveMut.isPending}
            >
              <span>{translate('cancel')}</span>
            </Button>
            <Button onClick={() => saveMut.mutate()} disabled={saveMut.isPending}>
              {saveMut.isPending ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : null}
              <span>{translate('save')}</span>
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ConfirmDialogRenderer />
      {rulesQ.isLoading && !dialogOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-background/60">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" aria-hidden />
        </div>
      )}
    </AdminPageContainer>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠