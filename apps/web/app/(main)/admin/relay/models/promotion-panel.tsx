// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * 限时活动管理面板(平台运维 · 模型管理页)。
 * 活动折扣作用于日常倍率(成本×3),最低 6 折(仍为成本×1.8);展示价与实扣价同源。
 */
import { toUserFriendlyMessage } from '@ihui/shared/utils'
import * as React from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from '@/components/common/Toaster'
import { Loader2, Pencil, Plus, Trash2 } from 'lucide-react'
import {
  Button,
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Input,
  Label,
} from '@ihui/ui-react'
import { fetchApi } from '@/lib/api'
import { unwrapApiResult } from '@/lib/api-result'
import { formatDateTimeLocalInput } from '@/lib/format'
import { useConfirm } from '@/hooks/use-confirm'

interface DiscountSchedule {
  id: string
  name: string
  modelId: string | null
  discountMultiplier: string
  startsAt: string
  endsAt: string
  enabled: boolean
}

interface DiscountForm {
  name: string
  scope: 'all' | 'model'
  modelId: string
  fold: string
  startsAt: string
  endsAt: string
}

function defaultForm(): DiscountForm {
  const now = new Date()
  const end = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000)
  end.setHours(23, 59, 0, 0)
  return {
    name: '',
    scope: 'all',
    modelId: '',
    fold: '6',
    startsAt: formatDateTimeLocalInput(now),
    endsAt: formatDateTimeLocalInput(end),
  }
}

function statusOf(item: DiscountSchedule, nowMs: number): { label: string; className: string } {
  if (!item.enabled) return { label: '已停用', className: 'bg-muted text-muted-foreground' }
  const start = Date.parse(item.startsAt)
  const end = Date.parse(item.endsAt)
  if (nowMs < start) return { label: '未开始', className: 'bg-muted text-muted-foreground' }
  if (nowMs >= end) return { label: '已结束', className: 'bg-muted text-muted-foreground' }
  return {
    label: '进行中',
    className: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400',
  }
}

function foldOf(item: DiscountSchedule): string {
  return String(Number((Number(item.discountMultiplier) * 10).toFixed(2)))
}

export function PromotionPanel() {
  const qc = useQueryClient()
  const { confirm, ConfirmDialogRenderer } = useConfirm()
  const [open, setOpen] = React.useState(false)
  const [editTarget, setEditTarget] = React.useState<DiscountSchedule | null>(null)
  const [form, setForm] = React.useState<DiscountForm>(defaultForm)
  const [nowMs, setNowMs] = React.useState(() => Date.now())
  React.useEffect(() => {
    const timer = window.setInterval(() => setNowMs(Date.now()), 30_000)
    return () => window.clearInterval(timer)
  }, [])

  const { data, isLoading, isError, error } = useQuery({
    queryKey: ['admin', 'relay', 'pricing', 'discounts'],
    queryFn: async () => {
      const r = await fetchApi<{ list: DiscountSchedule[]; total: number }>(
        '/api/admin/relay/pricing/discounts',
      )
      return unwrapApiResult(r)
    },
  })
  const list = data?.list ?? []

  const refresh = () => {
    qc.invalidateQueries({ queryKey: ['admin', 'relay', 'pricing', 'discounts'] })
    qc.invalidateQueries({ queryKey: ['admin', 'relay', 'models'] })
  }

  const saveMutation = useMutation({
    mutationFn: async (vars: { id?: string; body: Record<string, unknown> }) => {
      const r = await fetchApi(
        vars.id
          ? `/api/admin/relay/pricing/discounts/${vars.id}`
          : '/api/admin/relay/pricing/discounts',
        {
          method: vars.id ? 'PATCH' : 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(vars.body),
        },
      )
      return unwrapApiResult(r)
    },
    onSuccess: () => {
      toast.success(editTarget ? '活动已更新' : '活动已创建')
      setOpen(false)
      setEditTarget(null)
      refresh()
    },
    onError: (e: Error) => toast.error(toUserFriendlyMessage(e) || '保存活动失败'),
  })

  const toggleMutation = useMutation({
    mutationFn: async (item: DiscountSchedule) => {
      const r = await fetchApi(`/api/admin/relay/pricing/discounts/${item.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ enabled: !item.enabled }),
      })
      return unwrapApiResult(r)
    },
    onSuccess: () => {
      refresh()
    },
    onError: (e: Error) => toast.error(toUserFriendlyMessage(e) || '切换活动状态失败'),
  })

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const r = await fetchApi(`/api/admin/relay/pricing/discounts/${id}`, {
        method: 'DELETE',
      })
      return unwrapApiResult(r)
    },
    onSuccess: () => {
      toast.success('活动已删除')
      refresh()
    },
    onError: (e: Error) => toast.error(toUserFriendlyMessage(e) || '删除活动失败'),
  })

  const openCreate = () => {
    setEditTarget(null)
    setForm(defaultForm())
    setOpen(true)
  }

  const openEdit = (item: DiscountSchedule) => {
    setEditTarget(item)
    setForm({
      name: item.name,
      scope: item.modelId ? 'model' : 'all',
      modelId: item.modelId ?? '',
      fold: foldOf(item),
      startsAt: formatDateTimeLocalInput(new Date(item.startsAt)),
      endsAt: formatDateTimeLocalInput(new Date(item.endsAt)),
    })
    setOpen(true)
  }

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    const name = form.name.trim()
    if (!name) return toast.error('请填写活动名称')
    const fold = Number(form.fold)
    if (!Number.isFinite(fold) || fold < 6 || fold > 10) {
      return toast.error('活动折扣需在 6–10 折之间（最低 6 折，保留正毛利）')
    }
    const modelId = form.scope === 'model' ? form.modelId.trim() : null
    if (form.scope === 'model' && !modelId) return toast.error('请填写指定模型 ID')
    const start = new Date(form.startsAt)
    const end = new Date(form.endsAt)
    if (!Number.isFinite(start.getTime()) || !Number.isFinite(end.getTime())) {
      return toast.error('请填写有效的起止时间')
    }
    if (end <= start) return toast.error('结束时间必须晚于开始时间')
    saveMutation.mutate({
      id: editTarget?.id,
      body: {
        name,
        modelId,
        discountMultiplier: Number((fold / 10).toFixed(2)),
        startsAt: start.toISOString(),
        endsAt: end.toISOString(),
      },
    })
  }

  return (
    <section className="rounded-lg border border-line-container bg-card p-3">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="text-title font-semibold">限时活动价</h2>
          <p className="mt-0.5 text-label text-muted-foreground">
            日常倍率固定为成本×3；活动可下调至最低 6
            折（成本×1.8）。活动价即实际扣费价，到期自动恢复日常价，同一模型全渠道统一。
          </p>
        </div>
        <Button type="button" size="sm" onClick={openCreate}>
          <Plus className="h-4 w-4" />
          新建活动
        </Button>
      </div>

      <div className="mt-3 overflow-x-auto">
        {isLoading ? (
          <div className="flex items-center gap-2 py-4 text-label text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" />
            加载活动…
          </div>
        ) : isError ? (
          <p role="alert" className="py-3 text-label text-destructive">
            活动列表加载失败：{error instanceof Error ? toUserFriendlyMessage(error) : '请稍后重试'}
          </p>
        ) : list.length === 0 ? (
          <p className="py-3 text-label text-muted-foreground">
            暂无活动，当前所有模型按日常倍率（成本×3）展示并扣费。
          </p>
        ) : (
          <table className="w-full text-label">
            <thead>
              <tr className="border-b border-line-divider text-left text-muted-foreground">
                <th className="py-2 pr-3 font-medium">活动名称</th>
                <th className="py-2 pr-3 font-medium">适用范围</th>
                <th className="py-2 pr-3 font-medium">折扣</th>
                <th className="py-2 pr-3 font-medium">起止时间</th>
                <th className="py-2 pr-3 font-medium">状态</th>
                <th className="py-2 text-right font-medium">操作</th>
              </tr>
            </thead>
            <tbody>
              {list.map((item) => {
                const st = statusOf(item, nowMs)
                return (
                  <tr key={item.id} className="border-b border-line-divider last:border-b-0">
                    <td className="py-2 pr-3 font-medium">{item.name}</td>
                    <td className="py-2 pr-3 text-muted-foreground">
                      {item.modelId ? item.modelId : '全部模型'}
                    </td>
                    <td className="py-2 pr-3 tabular-nums">{foldOf(item)} 折</td>
                    <td className="py-2 pr-3 tabular-nums text-muted-foreground">
                      {new Date(item.startsAt).toLocaleString('zh-CN', {
                        month: 'numeric',
                        day: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                      {' 至 '}
                      {new Date(item.endsAt).toLocaleString('zh-CN', {
                        month: 'numeric',
                        day: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </td>
                    <td className="py-2 pr-3">
                      <span className={`rounded-md px-2 py-0.5 text-size-badge ${st.className}`}>
                        {st.label}
                      </span>
                    </td>
                    <td className="py-2 text-right">
                      <div className="inline-flex items-center gap-1">
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          disabled={toggleMutation.isPending}
                          onClick={() => toggleMutation.mutate(item)}
                        >
                          {item.enabled ? '停用' : '启用'}
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          onClick={() => openEdit(item)}
                        >
                          <Pencil className="h-4 w-4" />
                          编辑
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          disabled={deleteMutation.isPending}
                          onClick={async () => {
                            const ok = await confirm({
                              title: `确定删除活动「${item.name}」？`,
                              variant: 'destructive',
                            })
                            if (ok) {
                              deleteMutation.mutate(item.id)
                            }
                          }}
                        >
                          <Trash2 className="h-4 w-4" />
                          删除
                        </Button>
                      </div>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        )}
      </div>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>{editTarget ? '编辑限时活动' : '新建限时活动'}</DialogTitle>
          </DialogHeader>
          <form onSubmit={submit} className="space-y-3">
            <div className="space-y-1.5">
              <Label htmlFor="promo-name">活动名称</Label>
              <Input
                id="promo-name"
                value={form.name}
                onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                placeholder="例如：年末全场 6 折"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>适用范围</Label>
                <div className="flex items-center gap-3 pt-1.5 text-label">
                  <label className="inline-flex items-center gap-1.5">
                    <input
                      type="radio"
                      name="promo-scope"
                      checked={form.scope === 'all'}
                      onChange={() => setForm((f) => ({ ...f, scope: 'all' }))}
                    />
                    全部模型
                  </label>
                  <label className="inline-flex items-center gap-1.5">
                    <input
                      type="radio"
                      name="promo-scope"
                      checked={form.scope === 'model'}
                      onChange={() => setForm((f) => ({ ...f, scope: 'model' }))}
                    />
                    指定模型
                  </label>
                </div>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="promo-fold">折扣（折）</Label>
                <Input
                  id="promo-fold"
                  type="number"
                  min={6}
                  max={10}
                  step="0.5"
                  value={form.fold}
                  onChange={(e) => setForm((f) => ({ ...f, fold: e.target.value }))}
                />
                <p className="text-size-badge text-muted-foreground">6 折最低，即成本×1.8</p>
              </div>
            </div>
            {form.scope === 'model' ? (
              <div className="space-y-1.5">
                <Label htmlFor="promo-model">指定模型</Label>
                <Input
                  id="promo-model"
                  value={form.modelId}
                  onChange={(e) => setForm((f) => ({ ...f, modelId: e.target.value }))}
                  placeholder="填写模型 ID（同逻辑模型全渠道统一生效）"
                />
              </div>
            ) : null}
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="promo-start">开始时间</Label>
                <Input
                  id="promo-start"
                  type="datetime-local"
                  value={form.startsAt}
                  onChange={(e) => setForm((f) => ({ ...f, startsAt: e.target.value }))}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="promo-end">结束时间</Label>
                <Input
                  id="promo-end"
                  type="datetime-local"
                  value={form.endsAt}
                  onChange={(e) => setForm((f) => ({ ...f, endsAt: e.target.value }))}
                />
              </div>
            </div>
            <DialogFooter className="pt-1">
              <Button type="button" variant="tertiary" size="sm" onClick={() => setOpen(false)}>
                取消
              </Button>
              <Button type="submit" size="sm" disabled={saveMutation.isPending}>
                {saveMutation.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
                保存
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
      <ConfirmDialogRenderer />
    </section>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
