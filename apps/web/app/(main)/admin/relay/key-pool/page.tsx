// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { unwrapApiResult } from '@/lib/api-result'
import { RowDeleteButton } from '@/components/common/row-delete-button'
import * as React from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useLocale } from 'next-intl'
import { toast } from 'sonner'
import { fetchApi } from '@/lib/api'
import {
  Button,
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Input,
  KeyRound,
  Label,
  Loader2,
  Plus,
  Power,
  RefreshCw,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Switch,
} from '@ihui/ui-react'
import { SearchInput } from '@ihui/ui-react/search-input'
import { AdminPageContainer } from '@/components/common'
import { AdminPageHeading } from '@/components/admin/admin-page-heading'
import { DataTable, type Column } from '@/components/data/DataTable'
import { PasswordInput } from '@/components/ui/password-input'
import { Tooltip } from '@/components/feedback'
import { useConfirm } from '@/hooks/use-confirm'
import { createDateFormatter } from '@/lib/date-format'

const PAGE_SIZE = 20
const selectClass =
  'h-8 rounded-md border border-line-container bg-transparent px-2 py-1 text-xs shadow-elevation-sm focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-line-focus'

interface KeyRow {
  id: number
  providerCode: string
  name: string
  keyPrefix: string
  priority: number
  weight: number
  isEnabled: boolean
  healthStatus: string | null
  healthCheckedAt: string | null
  balanceCents: number | null
  remark: string | null
  updatedAt: string
}
interface ListData {
  list: KeyRow[]
  total: number
  page: number
  pageSize: number
}

const HEALTH_CLASS: Record<string, string> = {
  healthy: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400',
  degraded: 'bg-amber-500/10 text-amber-600 dark:text-amber-400',
  down: 'bg-red-500/10 text-red-600 dark:text-red-400',
}

const EMPTY_FORM = {
  providerCode: '',
  name: '',
  apiKey: '',
  priority: '0',
  weight: '1',
  isEnabled: true,
  remark: '',
}

export default function AdminRelayKeyPoolPage() {
  const locale = useLocale()
  const qc = useQueryClient()
  const { confirm, ConfirmDialogRenderer } = useConfirm()
  const [page, setPage] = React.useState(1)
  const [search, setSearch] = React.useState('')
  const [provider, setProvider] = React.useState('')
  const [enabled, setEnabled] = React.useState<'all' | 'true' | 'false'>('all')
  const [addOpen, setAddOpen] = React.useState(false)
  const [form, setForm] = React.useState(EMPTY_FORM)

  const qs = React.useMemo(() => {
    const p = new URLSearchParams({ page: String(page), pageSize: String(PAGE_SIZE) })
    if (search) p.set('search', search)
    if (provider) p.set('provider', provider)
    if (enabled !== 'all') p.set('enabled', enabled)
    return p.toString()
  }, [page, search, provider, enabled])

  const { data, isLoading } = useQuery({
    queryKey: ['admin', 'relay', 'key-pool', qs],
    queryFn: async () => {
      const r = await fetchApi<ListData>(`/api/admin/relay/key-pool?${qs}`)
      return unwrapApiResult(r)
    },
  })

  const list = data?.list ?? []
  const total = data?.total ?? 0

  const columns: Column<KeyRow>[] = [
    {
      key: 'name',
      title: '名称',
      render: (k) => (
        <div>
          <div className="font-medium">{k.name}</div>
          {k.remark && <div className="text-label text-muted-foreground">{k.remark}</div>}
        </div>
      ),
    },
    {
      key: 'provider',
      title: 'Provider',
      render: (k) => <span className="text-label">{k.providerCode}</span>,
    },
    {
      key: 'keyPrefix',
      title: 'Key 前缀',
      render: (k) => <span className="font-mono text-label">{k.keyPrefix}</span>,
    },
    {
      key: 'priority',
      title: '优先级',
      align: 'right',
      render: (k) => <span className="tabular-nums">{k.priority}</span>,
    },
    {
      key: 'weight',
      title: '权重',
      align: 'right',
      render: (k) => <span className="tabular-nums">{k.weight}</span>,
    },
    {
      key: 'isEnabled',
      title: '启用',
      render: (k) => (
        <span
          className={`rounded-md px-2 py-0.5 text-label ${
            k.isEnabled
              ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
              : 'bg-muted text-muted-foreground'
          }`}
        >
          {k.isEnabled ? '启用' : '禁用'}
        </span>
      ),
    },
    {
      key: 'health',
      title: '健康',
      render: (k) => (
        <span
          className={`rounded-md px-2 py-0.5 text-label ${
            HEALTH_CLASS[k.healthStatus ?? 'unknown'] ?? 'bg-muted text-muted-foreground'
          }`}
        >
          {k.healthStatus ?? 'unknown'}
        </span>
      ),
    },
    {
      key: 'balance',
      title: '余额(¥)',
      align: 'right',
      render: (k) => (
        <span className="tabular-nums">
          {k.balanceCents !== null && k.balanceCents !== undefined
            ? (k.balanceCents / 100).toFixed(2)
            : '-'}
        </span>
      ),
    },
    {
      key: 'updatedAt',
      title: '更新',
      render: (k) => (
        <span className="text-label text-muted-foreground">
          {k.updatedAt ? fmt.format(new Date(k.updatedAt)) : '-'}
        </span>
      ),
    },
    {
      key: 'action',
      title: '操作',
      align: 'right',
      render: (k) => (
        <div className="flex items-center justify-end gap-1">
          <Tooltip content="健康检查">
            <span className="inline-flex">
              <Button
                size="sm"
                variant="ghost"
                disabled={act.isPending}
                onClick={() =>
                  act.mutate({
                    url: `/api/admin/relay/key-pool/${k.id}/health`,
                    method: 'POST',
                  })
                }
              >
                <RefreshCw className="h-4 w-4" />
              </Button>
            </span>
          </Tooltip>
          <Tooltip content="切换启用">
            <span className="inline-flex">
              <Button
                size="sm"
                variant="ghost"
                disabled={act.isPending}
                onClick={() =>
                  act.mutate({
                    url: `/api/admin/relay/key-pool/${k.id}/toggle`,
                    method: 'POST',
                  })
                }
              >
                <Power className="h-4 w-4" />
              </Button>
            </span>
          </Tooltip>
          <Tooltip content="删除">
            <span className="inline-flex">
              <RowDeleteButton
                size="sm"
                variant="ghost"
                disabled={act.isPending}
                onClick={() => {
                  void confirm({
                    title: `删除 Key "${k.name}"?`,
                    variant: 'destructive',
                  }).then((ok) => {
                    if (ok) {
                      act.mutate({
                        url: `/api/admin/relay/key-pool/${k.id}`,
                        method: 'DELETE',
                      })
                    }
                  })
                }}
                tone="default"
                iconClassName="h-4 w-4"
              />
            </span>
          </Tooltip>
        </div>
      ),
    },
  ]
  const fmt = createDateFormatter(locale, 'shortDateTime')

  const act = useMutation({
    mutationFn: async (vars: { url: string; method: string }) => {
      const r = await fetchApi(vars.url, { method: vars.method })
      return unwrapApiResult(r)
    },
    onMutate: (vars) => {
      const action = vars.url.includes('/toggle')
        ? '已切换'
        : vars.url.includes('/health')
          ? '健康检查完成'
          : '已删除'
      return { action }
    },
    onSuccess: (_d, _v, ctx) => {
      toast.success(ctx?.action ?? '操作成功')
      qc.invalidateQueries({ queryKey: ['admin', 'relay', 'key-pool'] })
    },
    onError: (e: Error) => toast.error(e.message || '操作失败'),
  })

  const addMutation = useMutation({
    mutationFn: async (body: Record<string, unknown>) => {
      const r = await fetchApi('/api/admin/relay/key-pool', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      })
      return unwrapApiResult(r)
    },
    onSuccess: () => {
      toast.success('已添加')
      setAddOpen(false)
      setForm(EMPTY_FORM)
      qc.invalidateQueries({ queryKey: ['admin', 'relay', 'key-pool'] })
    },
    onError: (e: Error) => toast.error(e.message || '添加失败'),
  })

  const submitAdd = (e: React.FormEvent) => {
    e.preventDefault()
    if (!form.providerCode || !form.name || !form.apiKey) {
      toast.error('providerCode / name / apiKey 必填')
      return
    }
    addMutation.mutate({
      providerCode: form.providerCode,
      name: form.name,
      apiKey: form.apiKey,
      priority: Number(form.priority) || 0,
      weight: Number(form.weight) || 1,
      isEnabled: form.isEnabled,
      remark: form.remark || undefined,
    })
  }

  return (
    <AdminPageContainer>
      <div className="flex items-end justify-between">
        <AdminPageHeading
          icon={KeyRound}
          titleClassName="flex items-center gap-2"
          title="Key 池管理"
          subtitle="上游 API Key 调度、健康检查与余额监控"
        />
        <Button onClick={() => setAddOpen(true)}>
          <Plus className="h-4 w-4" />
          添加 Key
        </Button>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <SearchInput
          value={search}
          onChange={(e) => {
            setPage(1)
            setSearch(e.target.value)
          }}
          placeholder="搜索 name / provider / keyPrefix"
          wrapperClassName="max-w-xs flex-1"
        />
        <Input
          value={provider}
          onChange={(e) => {
            setPage(1)
            setProvider(e.target.value)
          }}
          placeholder="provider 编码"
          className="h-8 w-36 text-label"
        />
        <Select
          value={enabled}
          onValueChange={(v) => {
            setPage(1)
            setEnabled(v as 'all' | 'true' | 'false')
          }}
        >
          <SelectTrigger className={selectClass} aria-label="启用状态">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">全部</SelectItem>
            <SelectItem value="true">已启用</SelectItem>
            <SelectItem value="false">已禁用</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <DataTable
        columns={columns}
        data={list}
        rowKey={(k) => k.id}
        loading={isLoading}
        loadingRows={8}
        emptyState={<span className="text-muted-foreground">暂无数据</span>}
        pagination={{ page, pageSize: PAGE_SIZE, total }}
        onPageChange={setPage}
      />

      {/* 新增 Key：按钮点了必须真能填能提交，不能只是一个设了 state 却没人渲染的假开关 */}
      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>添加 Key</DialogTitle>
          </DialogHeader>
          <form onSubmit={submitAdd} className="space-y-3">
            <div className="space-y-1.5">
              <Label htmlFor="key-provider">provider 编码</Label>
              <Input
                id="key-provider"
                value={form.providerCode}
                onChange={(e) => setForm((f) => ({ ...f, providerCode: e.target.value }))}
                placeholder="如 openai / anthropic"
                autoComplete="off"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="key-name">名称</Label>
              <Input
                id="key-name"
                value={form.name}
                onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                placeholder="便于区分的名字"
                autoComplete="off"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="key-secret">API Key</Label>
              <PasswordInput
                id="key-secret"
                value={form.apiKey}
                onChange={(e) => setForm((f) => ({ ...f, apiKey: e.target.value }))}
                placeholder="sk-..."
                autoComplete="new-password"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="key-priority">优先级</Label>
                <Input
                  id="key-priority"
                  type="number"
                  value={form.priority}
                  onChange={(e) => setForm((f) => ({ ...f, priority: e.target.value }))}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="key-weight">权重</Label>
                <Input
                  id="key-weight"
                  type="number"
                  min={1}
                  value={form.weight}
                  onChange={(e) => setForm((f) => ({ ...f, weight: e.target.value }))}
                />
              </div>
            </div>
            <div className="flex items-center justify-between">
              <Label htmlFor="key-enabled">启用</Label>
              <Switch
                id="key-enabled"
                checked={form.isEnabled}
                onCheckedChange={(v) => setForm((f) => ({ ...f, isEnabled: v }))}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="key-remark">备注（可选）</Label>
              <Input
                id="key-remark"
                value={form.remark}
                onChange={(e) => setForm((f) => ({ ...f, remark: e.target.value }))}
                placeholder="用途、额度、到期提醒等"
              />
            </div>
            <DialogFooter className="pt-1">
              <Button type="button" variant="tertiary" size="sm" onClick={() => setAddOpen(false)}>
                取消
              </Button>
              <Button type="submit" size="sm" disabled={addMutation.isPending}>
                {addMutation.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
                保存
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
      {/* useConfirm 的弹层必须挂到页面上，否则删除二次确认永远不出现 */}
      <ConfirmDialogRenderer />
    </AdminPageContainer>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
