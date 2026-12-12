// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useLocale, useTranslations } from 'next-intl'
import { toast } from 'sonner'
import { fetchApi } from '@/lib/api'
import { apiFailureToError } from '@ihui/shared/utils'
import { PasswordInput } from '@/components/ui/password-input'
import {
  Badge,
  Button,
  CalendarCheck,
  Checkbox,
  Copy,
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  FileText,
  Input,
  Label,
  Loader2,
  LogIn,
  MonitorDown,
  PartyPopper,
  Pencil,
  Power,
  RefreshCw,
  SearchInput,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  ShieldAlert,
  ShieldCheck,
  Switch,
  Plus,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
  Trash2,
  TriangleAlert,
  Users,
  Wallet,
  Cpu,
} from '@ihui/ui-react'
import { Globe } from 'lucide-react'
import { Skeleton } from '@/components/ui/skeleton'
import { BackButton, ListPager } from '@/components/common'
import { Tooltip } from '@/components/feedback'
import { useConfirm } from '@/hooks/use-confirm'
import { useTauriIpcReady } from '@/hooks/use-desktop'
import { useWorkPanelStore } from '@/stores/work-panel'
import {
  closeDockedBrowser,
  doubaoWebLoginAutofill,
  doubaoWebLoginProbe,
  openStoreAccountBrowser,
  storeAccountBrowserUrl,
  storeAccountKeepaliveTarget,
  storeAccountProbe,
  storeAccountSession,
  DOUBAO_WEB_LOGIN_URL,
  type StoreProbeReport,
} from '@/lib/tauri-bridge'
import {
  doubaoProbeToImportAccount,
  relayWebLoginAccountToImport,
} from '@/lib/relay-web-login'
import {
  STORE_CATEGORY_LABEL,
  STORE_PLATFORMS,
  isStoreLoggedOutUrl,
} from '@ihui/shared/constants/store-platforms'

import {
  PAGE_SIZE,
  selectClass,
  maskProxyDisplay,
  PROVIDER_OPTIONS,
  type ListEnvelope,
  type ProxyStatus,
  type ProxyPoolRow,
  type ModelCatalogRow,
  PROXY_STATUS_LABEL,
  PROXY_STATUS_CLASS,
  toProxyStatus,
  pickList,
  pickTotal,
} from './account-pool-shared'

export function ProxyPoolPanel() {
  const locale = useLocale()
  const qc = useQueryClient()
  const { confirm, ConfirmDialogRenderer } = useConfirm()
  const [page, setPage] = React.useState(1)
  const [status, setStatus] = React.useState<'all' | ProxyStatus>('all')
  const [createOpen, setCreateOpen] = React.useState(false)
  const [form, setForm] = React.useState({ proxyUrl: '', providerCode: '', boundAccountId: '' })

  const qs = React.useMemo(() => {
    const p = new URLSearchParams({ page: String(page), pageSize: String(PAGE_SIZE) })
    if (status !== 'all') p.set('status', status)
    return p.toString()
  }, [page, status])

  const { data, isLoading, isError, error, refetch, isFetching } = useQuery({
    queryKey: ['admin', 'relay', 'proxy-pool', qs],
    queryFn: async () => {
      const r = await fetchApi<ListEnvelope<ProxyPoolRow> | ProxyPoolRow[]>(
        `/api/admin/relay/proxy-pool?${qs}`,
      )
      if (!r.success) throw new Error(r.error)
      return r.data
    },
  })

  React.useEffect(() => {
    if (isError && error) {
      toast.error(`代理池加载失败:${error instanceof Error ? error.message : '未知错误'}`)
    }
  }, [isError, error])

  const rows = pickList(data)
  const total = pickTotal(data)
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE))
  const fmt = new Intl.DateTimeFormat(locale, { dateStyle: 'short', timeStyle: 'short' })
  const invalidate = () => qc.invalidateQueries({ queryKey: ['admin', 'relay', 'proxy-pool'] })

  const createMut = useMutation({
    mutationFn: async (body: Record<string, unknown>) => {
      const r = await fetchApi<ProxyPoolRow>('/api/admin/relay/proxy-pool', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      })
      if (!r.success) throw new Error(r.error)
      return r.data
    },
    onSuccess: () => {
      toast.success('已新增代理')
      setCreateOpen(false)
      setForm({ proxyUrl: '', providerCode: '', boundAccountId: '' })
      invalidate()
    },
    onError: (e: Error) => toast.error(e.message || '新增代理失败'),
  })

  const statusMut = useMutation({
    mutationFn: async (vars: { id: string; status: ProxyStatus }) => {
      const r = await fetchApi<unknown>(`/api/admin/relay/proxy-pool/${vars.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: vars.status }),
      })
      if (!r.success) throw new Error(r.error)
      return r.data
    },
    onSuccess: () => {
      toast.success('代理状态已更新')
      invalidate()
    },
    onError: (e: Error) => toast.error(e.message || '更新代理状态失败'),
  })

  const deleteMut = useMutation({
    mutationFn: async (id: string) => {
      const r = await fetchApi<unknown>(`/api/admin/relay/proxy-pool/${id}`, { method: 'DELETE' })
      if (!r.success) throw new Error(r.error)
      return r.data
    },
    onSuccess: () => {
      toast.success('代理已删除')
      invalidate()
    },
    onError: (e: Error) => toast.error(e.message || '删除代理失败'),
  })

  const checkMut = useMutation({
    mutationFn: async (vars: { id: string; alive: boolean }) => {
      const r = await fetchApi<unknown>(`/api/admin/relay/proxy-pool/${vars.id}/check`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ alive: vars.alive }),
      })
      if (!r.success) throw new Error(r.error)
      return r.data
    },
    onSuccess: (_d, vars) => {
      toast.success(vars.alive ? '已标记为存活' : '已标记为失效')
      invalidate()
    },
    onError: (e: Error) => toast.error(e.message || '活性标记失败'),
  })

  const submitCreate = (e: React.FormEvent) => {
    e.preventDefault()
    const proxyUrl = form.proxyUrl.trim()
    if (!proxyUrl) {
      toast.error('代理地址必填')
      return
    }
    const body: Record<string, unknown> = { proxyUrl }
    if (form.providerCode) body.providerCode = form.providerCode
    const boundAccountId = form.boundAccountId.trim()
    if (boundAccountId) body.boundAccountId = boundAccountId
    createMut.mutate(body)
  }

  return (
    <>
      <div className="flex flex-wrap items-center gap-2">
        <Select
          value={status}
          onValueChange={(v) => {
            setPage(1)
            setStatus(v as 'all' | ProxyStatus)
          }}
        >
          <SelectTrigger className={selectClass} aria-label="代理状态">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">全部状态</SelectItem>
            <SelectItem value="active">可用</SelectItem>
            <SelectItem value="dead">失效</SelectItem>
            <SelectItem value="exhausted">耗尽</SelectItem>
          </SelectContent>
        </Select>
        <Button variant="outline" onClick={() => refetch()} disabled={isFetching}>
          <RefreshCw className={`h-4 w-4 ${isFetching ? 'animate-spin' : ''}`} />
          刷新
        </Button>
        <Button onClick={() => setCreateOpen(true)}>
          <Plus className="h-4 w-4" />
          新增代理
        </Button>
      </div>

      <div className="rounded-xl border border-border bg-card">
        <div className="overflow-x-auto">
          <table className="w-full text-body">
            <thead className="bg-muted/50 text-label uppercase text-muted-foreground [&>tr>th]:whitespace-nowrap">
              <tr>
                <th className="px-3 py-2 text-left">代理地址</th>
                <th className="px-3 py-2 text-left">平台</th>
                <th className="px-3 py-2 text-left">绑定账号</th>
                <th className="px-3 py-2 text-left">状态</th>
                <th className="px-3 py-2 text-right">失败次数</th>
                <th className="px-3 py-2 text-left">最近取用</th>
                <th className="px-3 py-2 text-left">最近检测</th>
                <th className="px-3 py-2 text-right">操作</th>
              </tr>
            </thead>
            <tbody>
              {isLoading ? (
                Array.from({ length: 6 }).map((_, i) => (
                  <tr key={`proxy-sk-${i}`}>
                    <td colSpan={8} className="px-3 py-2">
                      <Skeleton className="h-6 w-full" />
                    </td>
                  </tr>
                ))
              ) : isError ? (
                <tr>
                  <td colSpan={8} className="px-3 py-8 text-center text-red-500">
                    加载失败:{error instanceof Error ? error.message : '未知错误'}
                  </td>
                </tr>
              ) : rows.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-3 py-8 text-center text-muted-foreground">
                    暂无代理
                  </td>
                </tr>
              ) : (
                rows.map((p) => {
                  const rowStatus = toProxyStatus(p.status)
                  return (
                    <tr key={p.id}>
                      <td
                        className="max-w-[18rem] truncate px-3 py-2 font-mono text-label"
                        title={p.proxyUrl ? maskProxyDisplay(p.proxyUrl) : undefined}
                      >
                        {maskProxyDisplay(p.proxyUrl)}
                      </td>
                      <td className="px-3 py-2 text-label">{p.providerCode ?? '-'}</td>
                      <td
                        className="max-w-[12rem] truncate px-3 py-2 font-mono text-label"
                        title={p.boundAccountId ?? undefined}
                      >
                        {p.boundAccountId ?? '-'}
                      </td>
                      <td className="px-3 py-2">
                        <Badge variant="outline" className={PROXY_STATUS_CLASS[rowStatus]}>
                          {PROXY_STATUS_LABEL[rowStatus]}
                        </Badge>
                      </td>
                      <td className="px-3 py-2 text-right tabular-nums">{p.failCount ?? 0}</td>
                      <td className="px-3 py-2 text-label text-muted-foreground">
                        {p.lastPickedAt ? fmt.format(new Date(p.lastPickedAt)) : '-'}
                      </td>
                      <td className="px-3 py-2 text-label text-muted-foreground">
                        {p.lastCheckedAt ? fmt.format(new Date(p.lastCheckedAt)) : '-'}
                      </td>
                      <td className="px-3 py-2">
                        <div className="flex flex-wrap items-center justify-end gap-1">
                          <Select
                            value={rowStatus}
                            onValueChange={(v) =>
                              statusMut.mutate({ id: p.id, status: v as ProxyStatus })
                            }
                          >
                            <SelectTrigger className={selectClass} aria-label="修改代理状态">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="active">可用</SelectItem>
                              <SelectItem value="dead">失效</SelectItem>
                              <SelectItem value="exhausted">耗尽</SelectItem>
                            </SelectContent>
                          </Select>
                          <Button
                            size="xs"
                            variant="ghost"
                            className="px-2 text-label"
                            disabled={checkMut.isPending}
                            onClick={() => checkMut.mutate({ id: p.id, alive: true })}
                          >
                            有效
                          </Button>
                          <Button
                            size="xs"
                            variant="ghost"
                            className="px-2 text-label"
                            disabled={checkMut.isPending}
                            onClick={() => checkMut.mutate({ id: p.id, alive: false })}
                          >
                            失效
                          </Button>
                          <Tooltip content="删除代理">
                            <span className="inline-flex">
                              <Button
                                size="sm"
                                variant="ghost"
                                disabled={deleteMut.isPending}
                                onClick={() => {
                                  void confirm({
                                    title: `删除代理 "${p.proxyUrl ?? p.id}"?`,
                                    variant: 'destructive',
                                  }).then((ok) => {
                                    if (ok) deleteMut.mutate(p.id)
                                  })
                                }}
                              >
                                <Trash2 className="h-4 w-4" />
                              </Button>
                            </span>
                          </Tooltip>
                        </div>
                      </td>
                    </tr>
                  )
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      <ListPager
        summary={`共 ${total} 条`}
        page={page}
        totalPages={totalPages}
        pageLabel={`${page} / ${totalPages}`}
        prevLabel={'上一页'}
        nextLabel={'下一页'}
        onPrev={() => setPage((p) => Math.max(1, p - 1))}
        onNext={() => setPage((p) => p + 1)}
      />

      <Dialog open={createOpen} onOpenChange={(o) => !o && setCreateOpen(false)}>
        <DialogContent>
          <form onSubmit={submitCreate} className="space-y-4">
            <DialogHeader>
              <DialogTitle>新增代理</DialogTitle>
            </DialogHeader>
            <div className="space-y-2">
              <Label htmlFor="p-url">代理地址</Label>
              <Input
                id="p-url"
                value={form.proxyUrl}
                onChange={(e) => setForm({ ...form, proxyUrl: e.target.value })}
                placeholder="http://127.0.0.1:7890"
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="p-provider">平台(可选)</Label>
              <Select
                value={form.providerCode || 'none'}
                onValueChange={(v) => setForm({ ...form, providerCode: v === 'none' ? '' : v })}
              >
                <SelectTrigger id="p-provider" aria-label="代理平台">
                  <SelectValue placeholder="不限平台" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">不限平台</SelectItem>
                  {PROVIDER_OPTIONS.map((p) => (
                    <SelectItem key={p} value={p}>
                      {p}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="p-bound">绑定账号 id(可选)</Label>
              <Input
                id="p-bound"
                value={form.boundAccountId}
                onChange={(e) => setForm({ ...form, boundAccountId: e.target.value })}
                placeholder="留空则作为共享代理轮换"
              />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setCreateOpen(false)}>
                取消
              </Button>
              <Button type="submit" disabled={createMut.isPending}>
                {createMut.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
                保存
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialogRenderer />
    </>
  )
}

export function ModelCatalogPanel() {
  const locale = useLocale()
  const qc = useQueryClient()
  const { confirm, ConfirmDialogRenderer } = useConfirm()
  const [provider, setProvider] = React.useState('')
  const [createOpen, setCreateOpen] = React.useState(false)
  const [form, setForm] = React.useState({
    providerCode: '',
    alias: '',
    upstreamModel: '',
    displayName: '',
  })

  const qs = React.useMemo(() => {
    const p = new URLSearchParams()
    if (provider) p.set('provider', provider)
    return p.toString()
  }, [provider])

  const { data, isLoading, isError, error, refetch, isFetching } = useQuery({
    queryKey: ['admin', 'relay', 'model-catalog', qs],
    queryFn: async () => {
      const r = await fetchApi<ListEnvelope<ModelCatalogRow> | ModelCatalogRow[]>(
        `/api/admin/relay/model-catalog${qs ? `?${qs}` : ''}`,
      )
      if (!r.success) throw new Error(r.error)
      return r.data
    },
  })

  React.useEffect(() => {
    if (isError && error) {
      toast.error(`模型目录加载失败:${error instanceof Error ? error.message : '未知错误'}`)
    }
  }, [isError, error])

  const rows = pickList(data)
  const fmt = new Intl.DateTimeFormat(locale, { dateStyle: 'short', timeStyle: 'short' })
  const invalidate = () => qc.invalidateQueries({ queryKey: ['admin', 'relay', 'model-catalog'] })

  const createMut = useMutation({
    mutationFn: async (body: Record<string, unknown>) => {
      const r = await fetchApi<ModelCatalogRow>('/api/admin/relay/model-catalog', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      })
      if (!r.success) throw new Error(r.error)
      return r.data
    },
    onSuccess: () => {
      toast.success('已新增模型别名')
      setCreateOpen(false)
      setForm({ providerCode: '', alias: '', upstreamModel: '', displayName: '' })
      invalidate()
    },
    onError: (e: Error) => toast.error(e.message || '新增模型别名失败'),
  })

  const deleteMut = useMutation({
    mutationFn: async (id: string) => {
      const r = await fetchApi<unknown>(`/api/admin/relay/model-catalog/${id}`, {
        method: 'DELETE',
      })
      if (!r.success) throw new Error(r.error)
      return r.data
    },
    onSuccess: () => {
      toast.success('已删除模型别名')
      invalidate()
    },
    onError: (e: Error) => toast.error(e.message || '删除模型别名失败'),
  })

  const submitCreate = (e: React.FormEvent) => {
    e.preventDefault()
    if (!form.providerCode) {
      toast.error('请选择平台')
      return
    }
    const alias = form.alias.trim()
    const upstreamModel = form.upstreamModel.trim()
    if (!alias || !upstreamModel) {
      toast.error('别名与上游模型必填')
      return
    }
    const body: Record<string, unknown> = {
      providerCode: form.providerCode,
      alias,
      upstreamModel,
    }
    const displayName = form.displayName.trim()
    if (displayName) body.displayName = displayName
    createMut.mutate(body)
  }

  return (
    <>
      <div className="flex flex-wrap items-center gap-2">
        <Select value={provider || 'all'} onValueChange={(v) => setProvider(v === 'all' ? '' : v)}>
          <SelectTrigger className={selectClass} aria-label="平台">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">全部平台</SelectItem>
            {PROVIDER_OPTIONS.map((p) => (
              <SelectItem key={p} value={p}>
                {p}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Button variant="outline" onClick={() => refetch()} disabled={isFetching}>
          <RefreshCw className={`h-4 w-4 ${isFetching ? 'animate-spin' : ''}`} />
          刷新
        </Button>
        <Button onClick={() => setCreateOpen(true)}>
          <Plus className="h-4 w-4" />
          新增别名
        </Button>
      </div>

      <div className="rounded-xl border border-border bg-card">
        <div className="overflow-x-auto">
          <table className="w-full text-body">
            <thead className="bg-muted/50 text-label uppercase text-muted-foreground [&>tr>th]:whitespace-nowrap">
              <tr>
                <th className="px-3 py-2 text-left">平台</th>
                <th className="px-3 py-2 text-left">别名</th>
                <th className="px-3 py-2 text-left">上游模型</th>
                <th className="px-3 py-2 text-left">显示名</th>
                <th className="px-3 py-2 text-left">启用</th>
                <th className="px-3 py-2 text-left">创建时间</th>
                <th className="px-3 py-2 text-right">操作</th>
              </tr>
            </thead>
            <tbody>
              {isLoading ? (
                Array.from({ length: 6 }).map((_, i) => (
                  <tr key={`catalog-sk-${i}`}>
                    <td colSpan={7} className="px-3 py-2">
                      <Skeleton className="h-6 w-full" />
                    </td>
                  </tr>
                ))
              ) : isError ? (
                <tr>
                  <td colSpan={7} className="px-3 py-8 text-center text-red-500">
                    加载失败:{error instanceof Error ? error.message : '未知错误'}
                  </td>
                </tr>
              ) : rows.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-3 py-8 text-center text-muted-foreground">
                    暂无模型别名
                  </td>
                </tr>
              ) : (
                rows.map((m) => (
                  <tr key={m.id}>
                    <td className="px-3 py-2 text-label">{m.providerCode ?? '-'}</td>
                    <td
                      className="max-w-[14rem] truncate px-3 py-2 font-mono text-label"
                      title={m.alias ?? undefined}
                    >
                      {m.alias ?? '-'}
                    </td>
                    <td
                      className="max-w-[16rem] truncate px-3 py-2 font-mono text-label"
                      title={m.upstreamModel ?? undefined}
                    >
                      {m.upstreamModel ?? '-'}
                    </td>
                    <td
                      className="max-w-[14rem] truncate px-3 py-2 text-label"
                      title={m.displayName ?? undefined}
                    >
                      {m.displayName ?? '-'}
                    </td>
                    <td className="px-3 py-2">
                      <Badge
                        variant="outline"
                        className={
                          m.enabled === false
                            ? 'border-transparent bg-muted text-muted-foreground'
                            : 'border-transparent bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                        }
                      >
                        {m.enabled === false ? '已停用' : '已启用'}
                      </Badge>
                    </td>
                    <td className="px-3 py-2 text-label text-muted-foreground">
                      {m.createdAt ? fmt.format(new Date(m.createdAt)) : '-'}
                    </td>
                    <td className="px-3 py-2">
                      <div className="flex items-center justify-end gap-1">
                        <Tooltip content="删除别名">
                          <span className="inline-flex">
                            <Button
                              size="sm"
                              variant="ghost"
                              disabled={deleteMut.isPending}
                              onClick={() => {
                                void confirm({
                                  title: `删除别名 "${m.alias ?? m.id}"?`,
                                  variant: 'destructive',
                                }).then((ok) => {
                                  if (ok) deleteMut.mutate(m.id)
                                })
                              }}
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </span>
                        </Tooltip>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <Dialog open={createOpen} onOpenChange={(o) => !o && setCreateOpen(false)}>
        <DialogContent>
          <form onSubmit={submitCreate} className="space-y-4">
            <DialogHeader>
              <DialogTitle>新增模型别名</DialogTitle>
            </DialogHeader>
            <div className="space-y-2">
              <Label>平台</Label>
              <Select
                value={form.providerCode || 'none'}
                onValueChange={(v) => v !== 'none' && setForm({ ...form, providerCode: v })}
              >
                <SelectTrigger aria-label="模型平台">
                  <SelectValue placeholder="选择平台" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none" disabled>
                    选择平台
                  </SelectItem>
                  {PROVIDER_OPTIONS.map((p) => (
                    <SelectItem key={p} value={p}>
                      {p}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2">
                <Label htmlFor="m-alias">对外别名</Label>
                <Input
                  id="m-alias"
                  value={form.alias}
                  onChange={(e) => setForm({ ...form, alias: e.target.value })}
                  placeholder="如 kimi-k2"
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="m-upstream">上游模型</Label>
                <Input
                  id="m-upstream"
                  value={form.upstreamModel}
                  onChange={(e) => setForm({ ...form, upstreamModel: e.target.value })}
                  placeholder="如 kimi-k2-0905-preview"
                  required
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="m-display">显示名(可选)</Label>
              <Input
                id="m-display"
                value={form.displayName}
                onChange={(e) => setForm({ ...form, displayName: e.target.value })}
                placeholder="管理面/目录回显名称"
              />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setCreateOpen(false)}>
                取消
              </Button>
              <Button type="submit" disabled={createMut.isPending}>
                {createMut.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
                保存
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialogRenderer />
    </>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

