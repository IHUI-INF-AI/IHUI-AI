// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * 分时高峰倍率管理页(2026-09-17 立,PROJECT_PLAN 4-1 条目 7 缺失的管理端补齐)。
 *
 * 背景:4-1 交付时声明「管理端新增分时倍率 CRUD + 命中预览(/api/admin/relay/peak-pricing)」,
 * 但后端 5 端点落地后前端零消费(全仓无任何页面/api-client 引用),运营无法自助配置。
 * 本页补齐:规则列表(启停/编辑/删除)+ 新建/编辑 Dialog + 命中预览(排障:某模型某时刻实际生效倍率)。
 *
 * 数据源 /api/admin/relay/peak-pricing/rules(CRUD)+ /preview(只读解析)。
 * 时段一律按 UTC+8 判定(后端口径);前端仅做 HH:MM ↔ 分钟互转,不重复判定时区。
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
import { Clock, Loader2, Plus, Search } from 'lucide-react'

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
  Switch,
} from '@ihui/ui-react'
import { fetchApi } from '@/lib/api'
import { TruncatedText, AdminPageContainer } from '@/components/common'
import { AdminPageHeading } from '@/components/admin/admin-page-heading'
import { DataTable, type Column } from '@/components/data/DataTable'
import { useConfirm } from '@/hooks/use-confirm'
import { finishMutationSave } from '@/lib/mutation-feedback'

interface PeakRule {
  id: string
  name: string
  modelId: string | null
  providerCode: string | null
  daysOfWeek: number[]
  startMinute: number
  endMinute: number
  multiplier: number
  priority: number
  enabled: boolean
  remark: string | null
}

interface PreviewResult {
  modelId: string
  at: string
  multiplier: number
  ruleId: string | null
  ruleName: string | null
}

/** 星期选项:后端/JS 口径 0=周日,1=周一 … 6=周六 */
const DAY_OPTIONS: Array<{ value: number; labelKey: string }> = [
  { value: 1, labelKey: 'dayMon' },
  { value: 2, labelKey: 'dayTue' },
  { value: 3, labelKey: 'dayWed' },
  { value: 4, labelKey: 'dayThu' },
  { value: 5, labelKey: 'dayFri' },
  { value: 6, labelKey: 'daySat' },
  { value: 0, labelKey: 'daySun' },
]

/** 分钟 → HH:MM(跨日 endMinute=1440 显示为 24:00) */
function formatHHMM(minutes: number): string {
  const m = Math.max(0, Math.min(1440, Math.round(minutes)))
  const h = Math.floor(m / 60)
  const mm = m % 60
  return `${String(h).padStart(2, '0')}:${String(mm).padStart(2, '0')}`
}

/** HH:MM → 分钟;非法返回 null(调用方按非法处理,避免静默落 0 点) */
function parseHHMM(value: string): number | null {
  const matched = /^(\d{1,2}):(\d{1,2})$/.exec(value.trim())
  if (!matched) return null
  const h = Number(matched[1])
  const m = Number(matched[2])
  if (!Number.isFinite(h) || !Number.isFinite(m)) return null
  if (h < 0 || h > 24 || m < 0 || m > 59) return null
  const total = h * 60 + m
  if (total > 1440) return null
  return total
}

const emptyForm = {
  name: '',
  modelId: '',
  providerCode: '',
  days: [] as number[],
  startText: '09:00',
  endText: '18:00',
  multiplier: '1.5',
  priority: 0,
  enabled: true,
  remark: '',
}

export default function PeakPricingPage() {
  const t = useTranslations('admin.relayPeakPricing')
  const { confirm, ConfirmDialogRenderer } = useConfirm()
  const qc = useQueryClient()
  const [dialogOpen, setDialogOpen] = React.useState(false)
  const [editing, setEditing] = React.useState<PeakRule | null>(null)
  const [form, setForm] = React.useState(emptyForm)
  const [previewModel, setPreviewModel] = React.useState('')
  const [previewAt, setPreviewAt] = React.useState('')
  const [previewResult, setPreviewResult] = React.useState<PreviewResult | null>(null)

  const rulesQ = useQuery({
    queryKey: ['admin', 'relay', 'peak-pricing'],
    queryFn: async () => {
      const r = await fetchApi<{ list: PeakRule[]; total: number }>(
        '/api/admin/relay/peak-pricing/rules',
      )
      if (!r.success) throw new Error(r.error)
      return r.data.list
    },
  })

  const invalidate = () => {
    void qc.invalidateQueries({ queryKey: ['admin', 'relay', 'peak-pricing'] })
  }

  /** 星期集合展示:空数组 = 每天 */
  const formatDays = (days: number[]) => {
    if (!Array.isArray(days) || days.length === 0 || days.length === 7) return t('everyDay')
    const labels = DAY_OPTIONS.filter((d) => days.includes(d.value)).map((d) => t(d.labelKey))
    return labels.length > 0 ? labels.join('/') : t('everyDay')
  }

  const buildBody = () => {
    const start = parseHHMM(form.startText)
    const end = parseHHMM(form.endText)
    if (start === null) throw new Error(t('invalidStart'))
    if (end === null) throw new Error(t('invalidEnd'))
    if (end <= start) throw new Error(t('endAfterStart'))
    const multiplier = Number(form.multiplier)
    if (!Number.isFinite(multiplier) || multiplier < 0 || multiplier > 100) {
      throw new Error(t('multiplierInvalid'))
    }
    return {
      name: form.name.trim(),
      modelId: form.modelId.trim() || null,
      providerCode: form.providerCode.trim() || null,
      daysOfWeek: form.days,
      startMinute: start,
      endMinute: end,
      multiplier,
      priority: Number(form.priority) || 0,
      enabled: form.enabled,
      remark: form.remark.trim() || null,
    }
  }

  const saveMut = useMutation({
    mutationFn: async () => {
      const body = buildBody()
      const r = editing
        ? await fetchApi(`/api/admin/relay/peak-pricing/rules/${editing.id}`, {
            method: 'PATCH',
            body: JSON.stringify(body),
          })
        : await fetchApi('/api/admin/relay/peak-pricing/rules', {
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
        updatedText: t('updated'),
        createdText: t('created'),
      }),
    onError: (e: Error) => toast.error(toUserFriendlyMessage(e)),
  })

  const deleteMut = useMutation({
    mutationFn: async (id: string) => {
      const r = await fetchApi(`/api/admin/relay/peak-pricing/rules/${id}`, { method: 'DELETE' })
      return unwrapApiResult(r)
    },
    onSuccess: () => {
      invalidate()
      toast.success(t('deleted'))
    },
    onError: (e: Error) => toast.error(toUserFriendlyMessage(e)),
  })

  const toggleMut = useMutation({
    mutationFn: async (p: { id: string; enabled: boolean }) => {
      const r = await fetchApi(`/api/admin/relay/peak-pricing/rules/${p.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ enabled: p.enabled }),
      })
      return unwrapApiResult(r)
    },
    onSuccess: () => invalidate(),
    onError: (e: Error) => toast.error(toUserFriendlyMessage(e)),
  })

  const previewMut = useMutation({
    mutationFn: async () => {
      const modelId = previewModel.trim()
      if (!modelId) throw new Error(t('previewModelRequired'))
      const qs = new URLSearchParams({ modelId })
      if (previewAt) {
        const at = new Date(previewAt)
        if (Number.isNaN(at.getTime())) throw new Error(t('timeInvalid'))
        qs.set('at', at.toISOString())
      }
      const r = await fetchApi<PreviewResult>(
        `/api/admin/relay/peak-pricing/preview?${qs.toString()}`,
      )
      return unwrapApiResult(r)
    },
    onSuccess: (d) => setPreviewResult(d),
    onError: (e: Error) => toast.error(toUserFriendlyMessage(e)),
  })

  const openCreate = makeOpenFormHandler({ setEditing, setForm, form: emptyForm, setOpen: setDialogOpen })
  const openEdit = (rule: PeakRule) => {
    openEditFormDialog({
      item: rule,
      toForm: (rule) => ({
        name: rule.name,
        modelId: rule.modelId ?? '',
        providerCode: rule.providerCode ?? '',
        days: Array.isArray(rule.daysOfWeek) ? rule.daysOfWeek : [],
        startText: formatHHMM(rule.startMinute),
        endText: formatHHMM(rule.endMinute),
        multiplier: String(rule.multiplier),
        priority: rule.priority,
        enabled: rule.enabled,
        remark: rule.remark ?? '',
      }),
      setEditing,
      setForm,
      setOpen: setDialogOpen,
    })
  }

  const busy = saveMut.isPending || deleteMut.isPending || toggleMut.isPending

  const columns: Column<PeakRule>[] = [
    { key: 'name', title: t('colName'), render: (rule) => <TruncatedText value={rule.name} /> },
    {
      key: 'scope',
      title: t('colScope'),
      render: (rule) => (
        <span className="text-muted-foreground">
          {rule.modelId ? (
            <TruncatedText value={rule.modelId} />
          ) : rule.providerCode ? (
            t('scopeProvider', { provider: rule.providerCode })
          ) : (
            t('scopeGlobal')
          )}
        </span>
      ),
    },
    { key: 'days', title: t('colDays'), render: (rule) => formatDays(rule.daysOfWeek) },
    {
      key: 'window',
      title: t('colWindow'),
      render: (rule) => (
        <span className="tabular-nums">
          {formatHHMM(rule.startMinute)} - {formatHHMM(rule.endMinute)}
        </span>
      ),
    },
    {
      key: 'multiplier',
      title: t('colMultiplier'),
      render: (rule) => <span className="tabular-nums font-medium">×{rule.multiplier}</span>,
    },
    {
      key: 'priority',
      title: t('colPriority'),
      render: (rule) => <span className="tabular-nums">{rule.priority}</span>,
    },
    {
      key: 'enabled',
      title: t('colEnabled'),
      render: (rule) => (
        <Switch
          checked={rule.enabled}
          onCheckedChange={(v) => toggleMut.mutate({ id: rule.id, enabled: v })}
          disabled={busy}
          aria-label={t('enableAria', { name: rule.name })}
        />
      ),
    },
    {
      key: 'action',
      title: t('colActions'),
      render: (rule) => (
        <div className="flex gap-1">
          <Button size="xs" variant="outline" onClick={() => openEdit(rule)}>
            <span>{t('edit')}</span>
          </Button>
          <RowDeleteButton
            size="xs"
            variant="outline"
            disabled={busy}
            onClick={() => {
              void confirm({
                title: t('deleteTitle'),
                description: t('deleteDesc', { name: rule.name }),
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

  return (
    <AdminPageContainer>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <AdminPageHeading
          icon={Clock}
          iconClassName="h-5 w-5"
          iconAriaHidden
          titleClassName="flex items-center gap-2"
          title={t('pageTitle')}
          subtitle={t('pageSubtitle')}
        />
        <Button size="sm" onClick={openCreate}>
          <Plus className="h-4 w-4" aria-hidden />
          <span>{t('create')}</span>
        </Button>
      </div>

      <DataTable
        columns={columns}
        data={rulesQ.data ?? []}
        rowKey={(rule) => rule.id}
        loading={rulesQ.isLoading}
        loadingRows={6}
        emptyState={
          <span className="text-muted-foreground">
            {t('empty')}
          </span>
        }
      />
      <div className="rounded-lg p-3">
        <h2 className="text-body font-medium">{t('previewTitle')}</h2>
        <p className="mt-1 text-label text-muted-foreground">
          {t('previewHint')}
        </p>
        <div className="mt-3 flex flex-wrap items-end gap-2">
          <div className="min-w-[200px] flex-1 space-y-1.5">
            <Label htmlFor="peak-preview-model">{t('previewModelLabel')}</Label>
            <Input
              id="peak-preview-model"
              value={previewModel}
              onChange={(e) => setPreviewModel(e.target.value)}
              placeholder={t('previewModelPlaceholder')}
            />
          </div>
          <div className="min-w-[200px] flex-1 space-y-1.5">
            <Label htmlFor="peak-preview-at">{t('previewAtLabel')}</Label>
            <Input
              id="peak-preview-at"
              type="datetime-local"
              value={previewAt}
              onChange={(e) => setPreviewAt(e.target.value)}
            />
          </div>
          <Button
            size="sm"
            variant="outline"
            onClick={() => previewMut.mutate()}
            disabled={previewMut.isPending}
          >
            {previewMut.isPending ? (
              <LoaderIcon className="h-4 w-4 animate-spin" aria-hidden />
            ) : (
              <Search className="h-4 w-4" aria-hidden />
            )}
            <span>{t('preview')}</span>
          </Button>
        </div>
        {previewResult && (
          <p className="mt-3 text-label">
            {t('previewResult', { model: previewResult.modelId, time: formatDate(new Date(previewResult.at)), multiplier: `×${previewResult.multiplier}` })}{' '}
            {previewResult.ruleName
              ? t('previewMatched', { rule: previewResult.ruleName })
              : t('previewUnmatched')}
          </p>
        )}
      </div>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editing ? t('editTitle') : t('createTitle')}</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label htmlFor="peak-name">{t('nameLabel')}</Label>
              <Input
                id="peak-name"
                value={form.name}
                onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                placeholder={t('namePlaceholder')}
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="peak-model">{t('modelLabel')}</Label>
                <Input
                  id="peak-model"
                  value={form.modelId}
                  onChange={(e) => setForm((f) => ({ ...f, modelId: e.target.value }))}
                  placeholder={t('modelPlaceholder')}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="peak-provider">{t('providerLabel')}</Label>
                <Input
                  id="peak-provider"
                  value={form.providerCode}
                  onChange={(e) => setForm((f) => ({ ...f, providerCode: e.target.value }))}
                  placeholder={t('providerPlaceholder')}
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label>{t('daysLabel')}</Label>
              <div className="flex flex-wrap gap-1.5">
                {DAY_OPTIONS.map((d) => {
                  const active = form.days.includes(d.value)
                  return (
                    <Button
                      key={d.value}
                      size="xs"
                      variant={active ? 'default' : 'outline'}
                      aria-pressed={active}
                      onClick={() =>
                        setForm((f) => ({
                          ...f,
                          days: active ? f.days.filter((x) => x !== d.value) : [...f.days, d.value],
                        }))
                      }
                    >
                      <span>{t(d.labelKey)}</span>
                    </Button>
                  )
                })}
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="peak-start">{t('startLabel')}</Label>
                <Input
                  id="peak-start"
                  value={form.startText}
                  onChange={(e) => setForm((f) => ({ ...f, startText: e.target.value }))}
                  placeholder="09:00"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="peak-end">{t('endLabel')}</Label>
                <Input
                  id="peak-end"
                  value={form.endText}
                  onChange={(e) => setForm((f) => ({ ...f, endText: e.target.value }))}
                  placeholder="18:00"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="peak-multiplier">{t('multiplierLabel')}</Label>
                <Input
                  id="peak-multiplier"
                  inputMode="decimal"
                  value={form.multiplier}
                  onChange={(e) => setForm((f) => ({ ...f, multiplier: e.target.value }))}
                  placeholder="1.5"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="peak-priority">{t('priorityLabel')}</Label>
                <Input
                  id="peak-priority"
                  inputMode="numeric"
                  value={String(form.priority)}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, priority: Number(e.target.value) || 0 }))
                  }
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="peak-remark">{t('remarkLabel')}</Label>
              <Input
                id="peak-remark"
                value={form.remark}
                onChange={(e) => setForm((f) => ({ ...f, remark: e.target.value }))}
              />
            </div>
            <div className="flex items-center justify-between">
              <Label htmlFor="peak-enabled">{t('enabledLabel')}</Label>
              <Switch
                id="peak-enabled"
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
              <span>{t('cancel')}</span>
            </Button>
            <Button onClick={() => saveMut.mutate()} disabled={saveMut.isPending}>
              {saveMut.isPending ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : null}
              <span>{t('save')}</span>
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