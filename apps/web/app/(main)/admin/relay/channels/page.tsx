// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { unwrapApiResult } from '@/lib/api-result'
import * as React from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { toast } from 'sonner'
import {
  Layers,
  Users,
  AlertTriangle,
  Gauge,
  Plus,
  Trash2,
  ChevronDown,
  ChevronRight,
  Zap,
  RotateCcw,
  Loader2,
  FlaskConical,
  Power,
} from 'lucide-react'
import { fetchApi } from '@/lib/api'
import { useRelayOpsWs } from '@/hooks/use-relay-ops-ws'
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
  Button,
  Input,
  Label,
  Switch,
  Badge,
  Checkbox,
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogDescription,
  Select,
  SelectTrigger,
  SelectContent,
  SelectItem,
  SelectValue,
} from '@ihui/ui-react'
import { Skeleton } from '@/components/ui/skeleton'
import { AdminPageContainer, AdminPageTitle } from '@/components/common'
import { DataTable, type Column } from '@/components/data/DataTable'
import { Tooltip, confirmDialog } from '@/components/feedback'

type Strategy = 'weight' | 'round-robin' | 'least-latency'
type CircuitState = 'closed' | 'open' | 'half-open'

interface ChannelGroup {
  id: string
  name: string
  description: string | null
  loadBalanceStrategy: Strategy
  enabled: boolean
  priority: number
  memberCount: number
}
interface MemberRow {
  memberId: string
  keyPoolId: string
  weight: number
  keyPoolName: string | null
  keyPoolProviderCode: string | null
  circuitState: CircuitState
  avgLatencyMs: number | null
}
interface GroupStats {
  memberCount: number
  circuitSummary: { closed: number; open: number; halfOpen: number }
  members: MemberRow[]
}

// Connectivity test result (matches backend :id/test response).
interface ChannelTestResult {
  success: boolean
  latencyMs: number
  response: string | null
  tokensUsed: number
  error: string | null
}
interface BatchToggleResp {
  updated: number
  failed: number
}

const STRATEGY_KEYS: Record<
  Strategy,
  'strategyWeight' | 'strategyRoundRobin' | 'strategyLeastLatency'
> = {
  weight: 'strategyWeight',
  'round-robin': 'strategyRoundRobin',
  'least-latency': 'strategyLeastLatency',
}
const CIRCUIT_CLASS: Record<CircuitState, string> = {
  closed: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400',
  open: 'bg-red-500/10 text-red-600 dark:text-red-400',
  'half-open': 'bg-amber-500/10 text-amber-600 dark:text-amber-400',
}
const CIRCUIT_KEYS: Record<CircuitState, 'circuitClosed' | 'circuitOpen' | 'circuitHalfOpen'> = {
  closed: 'circuitClosed',
  open: 'circuitOpen',
  'half-open': 'circuitHalfOpen',
}
const maskId = (id: string) => `${id.slice(0, 4)}…${id.slice(-4)}`
const EMPTY_FORM = { name: '', description: '', strategy: 'weight' as Strategy, priority: '0' }

export default function AdminRelayChannelsPage() {
  const t = useTranslations('relayChannels')
  const qc = useQueryClient()
  const { realtimeConnected, snapshot } = useRelayOpsWs()
  const [expanded, setExpanded] = React.useState<string | null>(null)
  const [createOpen, setCreateOpen] = React.useState(false)
  const [form, setForm] = React.useState(EMPTY_FORM)
  const [addForm, setAddForm] = React.useState<{
    groupId: string
    keyPoolId: string
    weight: string
  } | null>(null)
  // 2026-07-31 新增:批量选择 + 连通性测试
  const [selected, setSelected] = React.useState<Set<string>>(new Set())
  const [testTarget, setTestTarget] = React.useState<{ keyPoolId: string; name: string } | null>(
    null,
  )
  const [testForm, setTestForm] = React.useState<{ model: string; prompt: string }>({
    model: '',
    prompt: 'hi',
  })
  const [testResult, setTestResult] = React.useState<ChannelTestResult | null>(null)

  const { data, isLoading } = useQuery({
    queryKey: ['admin', 'relay', 'channels'],
    queryFn: async () => {
      const r = await fetchApi<{ list: ChannelGroup[] }>('/api/admin/relay/channels/groups')
      if (!r.success) throw new Error(r.error)
      const groups = r.data.list
      const statsRes = await Promise.all(
        groups.map(async (g) => {
          const sr = await fetchApi<GroupStats>(`/api/admin/relay/channels/groups/${g.id}/stats`)
          return sr.success ? sr.data : null
        }),
      )
      return { groups, stats: statsRes }
    },
    refetchInterval: realtimeConnected ? false : 30_000,
  })

  // #58 WS 实时化:服务端 15s 推快照,形状与 REST 一致,直接热替换缓存;
  // WS 断连时回落上方 30s 轮询(realtimeConnected=false)。
  React.useEffect(() => {
    if (!snapshot) return
    qc.setQueryData(['admin', 'relay', 'channels'], {
      groups: snapshot.channels.groups,
      stats: snapshot.channels.stats,
    })
  }, [qc, snapshot])

  const groups = data?.groups ?? []
  const stats = data?.stats ?? []
  const totalMembers = stats.reduce((s, x) => s + (x?.memberCount ?? 0), 0)
  const openCircuits = stats.reduce(
    (s, x) => s + (x?.circuitSummary.open ?? 0) + (x?.circuitSummary.halfOpen ?? 0),
    0,
  )
  const latencies = stats
    .flatMap((x) => x?.members ?? [])
    .map((m) => m.avgLatencyMs)
    .filter((v): v is number => v !== undefined && v !== null)
  const avgLatency = latencies.length
    ? Math.round(latencies.reduce((s, v) => s + v, 0) / latencies.length)
    : null
  const invalidate = () => qc.invalidateQueries({ queryKey: ['admin', 'relay', 'channels'] })

  const actMut = useMutation({
    mutationFn: async (vars: {
      url: string
      method: 'POST' | 'PATCH' | 'DELETE'
      body?: unknown
    }) => {
      const r = await fetchApi(vars.url, {
        method: vars.method,
        headers: vars.body ? { 'Content-Type': 'application/json' } : undefined,
        body: vars.body ? JSON.stringify(vars.body) : undefined,
      })
      return unwrapApiResult(r)
    },
    onSuccess: (_d, vars) => {
      const isGroup = !vars.url.includes('/members')
      if (vars.method === 'PATCH') {
        invalidate()
        return
      }
      const msg =
        vars.method === 'POST'
          ? isGroup
            ? t('createdGroup')
            : t('addedMember')
          : isGroup
            ? t('deleted')
            : t('removedMember')
      toast.success(msg)
      if (vars.method === 'POST' && isGroup) {
        setCreateOpen(false)
        setForm(EMPTY_FORM)
      }
      if (vars.method === 'POST' && !isGroup) setAddForm(null)
      invalidate()
    },
    onError: (e: Error) => toast.error(e.message || t('operationFailed')),
  })

  const probeMut = useMutation({
    mutationFn: async (vars: { keyPoolId: string; mode: 'test' | 'reset' }) => {
      const url =
        vars.mode === 'test'
          ? `/api/admin/relay/channels/test/${vars.keyPoolId}`
          : `/api/admin/relay/channels/test/${vars.keyPoolId}/reset-circuit`
      const r = await fetchApi<{ ok?: boolean; latencyMs?: number; errorMessage?: string | null }>(
        url,
        { method: 'POST' },
      )
      if (!r.success) throw new Error(r.error)
      return { mode: vars.mode, data: r.data }
    },
    onSuccess: (r) => {
      if (r.mode === 'test') {
        const d = r.data
        if (d?.ok) toast.success(t('probeSuccess', { latency: d.latencyMs ?? 0 }))
        else toast.error(t('probeFailed', { error: d?.errorMessage ?? '' }))
      } else {
        toast.success(t('circuitReset'))
      }
      invalidate()
    },
    onError: (e: Error) => toast.error(e.message || t('operationFailed')),
  })

  // Batch enable/disable via the batch-toggle endpoint.
  const batchToggleMut = useMutation({
    mutationFn: async (vars: { ids: string[]; enabled: boolean }) => {
      const r = await fetchApi<BatchToggleResp>('/api/admin/relay/channels/batch-toggle', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(vars),
      })
      return unwrapApiResult(r)
    },
    onSuccess: (d, vars) => {
      if (d.failed > 0) {
        toast.warning(
          vars.enabled
            ? t('batchEnabledPartial', { updated: d.updated, failed: d.failed })
            : t('batchDisabledPartial', { updated: d.updated, failed: d.failed }),
        )
      } else {
        toast.success(
          vars.enabled
            ? t('batchEnabled', { updated: d.updated })
            : t('batchDisabled', { updated: d.updated }),
        )
      }
      setSelected(new Set())
      invalidate()
    },
    onError: (e: Error) => toast.error(e.message || t('batchOperationFailed')),
  })

  // Batch delete by calling the single-delete endpoint.
  const batchDeleteMut = useMutation({
    mutationFn: async (ids: string[]) => {
      const results = await Promise.allSettled(
        ids.map((id) => fetchApi(`/api/admin/relay/channels/groups/${id}`, { method: 'DELETE' })),
      )
      const fulfilled = results.filter((r) => r.status === 'fulfilled').length
      const rejected = results.length - fulfilled
      return { fulfilled, rejected }
    },
    onSuccess: (d) => {
      if (d.rejected > 0)
        toast.warning(t('batchDeletedPartial', { deleted: d.fulfilled, failed: d.rejected }))
      else toast.success(t('batchDeleted', { deleted: d.fulfilled }))
      setSelected(new Set())
      invalidate()
    },
    onError: (e: Error) => toast.error(e.message || t('batchDeleteFailed')),
  })

  // Connectivity test via the free :id/test endpoint.
  const testChannelMut = useMutation({
    mutationFn: async (vars: { keyPoolId: string; model: string; prompt: string }) => {
      const r = await fetchApi<ChannelTestResult>(
        `/api/admin/relay/channels/${vars.keyPoolId}/test`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ model: vars.model, prompt: vars.prompt }),
        },
      )
      return unwrapApiResult(r)
    },
    onSuccess: (d) => {
      setTestResult(d)
      if (d.success) toast.success(t('testSuccess', { latency: d.latencyMs, tokens: d.tokensUsed }))
      else toast.error(t('testFailedReason', { error: d.error ?? t('unknownError') }))
    },
    onError: (e: Error) => {
      setTestResult(null)
      toast.error(e.message || t('testFailed'))
    },
  })

  const submitCreate = (e: React.FormEvent) => {
    e.preventDefault()
    if (!form.name.trim()) return toast.error(t('groupNameRequired'))
    actMut.mutate({
      url: '/api/admin/relay/channels/groups',
      method: 'POST',
      body: {
        name: form.name.trim(),
        description: form.description || null,
        loadBalanceStrategy: form.strategy,
        priority: Number(form.priority) || 0,
        enabled: true,
      },
    })
  }
  const submitAddMember = (e: React.FormEvent) => {
    e.preventDefault()
    if (!addForm) return
    if (!addForm.keyPoolId.trim()) return toast.error(t('keyPoolRequired'))
    actMut.mutate({
      url: `/api/admin/relay/channels/groups/${addForm.groupId}/members`,
      method: 'POST',
      body: { keyPoolId: addForm.keyPoolId.trim(), weight: Number(addForm.weight) || 1 },
    })
  }

  // Batch selection and test dialog controls.
  const toggleSelect = (id: string) => {
    setSelected((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }
  const toggleSelectAll = (ids: string[]) => {
    setSelected((prev) => {
      if (ids.every((id) => prev.has(id))) return new Set()
      return new Set(ids)
    })
  }
  const openTestDialog = (keyPoolId: string, name: string) => {
    setTestTarget({ keyPoolId, name })
    setTestForm({ model: '', prompt: 'hi' })
    setTestResult(null)
  }
  const submitTest = (e: React.FormEvent) => {
    e.preventDefault()
    if (!testTarget) return
    if (!testForm.model.trim()) return toast.error(t('modelRequired'))
    testChannelMut.mutate({
      keyPoolId: testTarget.keyPoolId,
      model: testForm.model.trim(),
      prompt: testForm.prompt || 'hi',
    })
  }

  const KPI = [
    {
      label: t('kpiGroups'),
      value: groups.length as string | number,
      icon: Layers,
      color: 'text-primary',
    },
    {
      label: t('kpiMembers'),
      value: totalMembers as string | number,
      icon: Users,
      color: 'text-emerald-600 dark:text-emerald-400',
    },
    {
      label: t('kpiOpenCircuits'),
      value: openCircuits as string | number,
      icon: AlertTriangle,
      color: 'text-red-600 dark:text-red-400',
    },
    {
      label: t('kpiAvgLatency'),
      value: avgLatency === null ? '—' : `${avgLatency}ms`,
      icon: Gauge,
      color: 'text-amber-600 dark:text-amber-400',
    },
  ]

  return (
    <AdminPageContainer>
      <div className="flex items-end justify-between">
        <div>
          <AdminPageTitle className="flex items-center gap-2">
            <Layers className="h-6 w-6 text-primary" /> {t('title')}
          </AdminPageTitle>
          <p className="page-subtitle">{t('subtitle')}</p>
        </div>
        <Button onClick={() => setCreateOpen(true)}>
          <Plus className="h-4 w-4" /> {t('createGroup')}
        </Button>
      </div>

      <div className="grid grid-cols-1 gap-3 min-[640px]:grid-cols-2 min-[1024px]:grid-cols-4">
        {KPI.map((k) => (
          <Card key={k.label}>
            <CardHeader className="pb-2">
              <CardTitle className="flex items-center justify-between gap-2 text-label font-medium text-muted-foreground">
                <span className="min-w-0 truncate">{k.label}</span>
                <k.icon className={`h-4 w-4 shrink-0 ${k.color}`} />
              </CardTitle>
            </CardHeader>
            <CardContent>
              {isLoading ? (
                <Skeleton className="h-7 w-16" />
              ) : (
                <div className={`text-display font-bold tabular-nums ${k.color}`}>{k.value}</div>
              )}
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="space-y-3">
        {isLoading ? (
          <Card>
            <CardContent className="py-6">
              <Skeleton className="h-16 w-full" />
            </CardContent>
          </Card>
        ) : groups.length === 0 ? (
          <Card>
            <CardContent className="py-10 text-center text-body text-muted-foreground">
              {t('emptyGroups')}
            </CardContent>
          </Card>
        ) : (
          <>
            {/* 2026-07-31 新增:批量操作工具栏(选中时显示) */}
            {selected.size > 0 && (
              <Card>
                <CardContent className="flex flex-wrap items-center gap-2 py-3">
                  <span className="text-body font-medium">
                    {t('selectedCount', { count: selected.size })}
                  </span>
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={batchToggleMut.isPending}
                    onClick={() => batchToggleMut.mutate({ ids: [...selected], enabled: true })}
                  >
                    <Power className="h-3 w-3" /> {t('batchEnable')}
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={batchToggleMut.isPending}
                    onClick={() => batchToggleMut.mutate({ ids: [...selected], enabled: false })}
                  >
                    <Power className="h-3 w-3" /> {t('batchDisable')}
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    className="text-destructive hover:text-destructive"
                    disabled={batchDeleteMut.isPending}
                    onClick={() => {
                      void confirmDialog({
                        title: t('confirmBatchDelete', { count: selected.size }),
                      }).then((ok) => {
                        if (ok) batchDeleteMut.mutate([...selected])
                      })
                    }}
                  >
                    <Trash2 className="h-3 w-3" /> {t('batchDelete')}
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => setSelected(new Set())}>
                    {t('clearSelection')}
                  </Button>
                </CardContent>
              </Card>
            )}
            {/* 全选行 */}
            <div className="flex items-center gap-2 px-1">
              <Checkbox
                checked={groups.length > 0 && selected.size === groups.length}
                onCheckedChange={() => toggleSelectAll(groups.map((g) => g.id))}
                aria-label={t('selectAll')}
              />
              <span className="text-label text-muted-foreground">
                {selected.size > 0
                  ? t('selectedOfTotal', { selected: selected.size, total: groups.length })
                  : t('groupsSelectHint', { count: groups.length })}
              </span>
            </div>
            {groups.map((g, i) => {
              const st = stats[i]
              const isOpen = expanded === g.id
              const members = st?.members ?? []

              const memberColumns: Column<MemberRow>[] = [
                {
                  key: 'keyPool',
                  title: 'Key Pool',
                  render: (m) => (
                    <Tooltip content={m.keyPoolId}>
                      <span className="font-mono text-label">
                        {m.keyPoolName ?? maskId(m.keyPoolId)}
                      </span>
                    </Tooltip>
                  ),
                },
                {
                  key: 'provider',
                  title: 'Provider',
                  render: (m) => <span className="text-label">{m.keyPoolProviderCode ?? '—'}</span>,
                },
                {
                  key: 'weight',
                  title: t('colWeight'),
                  align: 'right',
                  render: (m) => <span className="tabular-nums">{m.weight}</span>,
                },
                {
                  key: 'circuit',
                  title: t('colCircuit'),
                  render: (m) => (
                    <Badge className={CIRCUIT_CLASS[m.circuitState]}>
                      {t(CIRCUIT_KEYS[m.circuitState])}
                    </Badge>
                  ),
                },
                {
                  key: 'latency',
                  title: t('colLatency'),
                  align: 'right',
                  render: (m) => (
                    <span className="tabular-nums">
                      {m.avgLatencyMs === null ? '—' : `${Math.round(m.avgLatencyMs)}ms`}
                    </span>
                  ),
                },
                {
                  key: 'action',
                  title: t('colAction'),
                  align: 'right',
                  render: (m) => (
                    <div className="flex items-center justify-end gap-1">
                      <Button
                        variant="ghost"
                        size="icon-xs"
                        disabled={probeMut.isPending}
                        onClick={() => probeMut.mutate({ keyPoolId: m.keyPoolId, mode: 'test' })}
                        aria-label={t('probe')}
                      >
                        <Zap className="h-3 w-3" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon-xs"
                        disabled={testChannelMut.isPending}
                        onClick={() =>
                          openTestDialog(m.keyPoolId, m.keyPoolName ?? maskId(m.keyPoolId))
                        }
                        aria-label={t('connectivityTest')}
                      >
                        <FlaskConical className="h-3 w-3" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon-xs"
                        disabled={probeMut.isPending}
                        onClick={() => probeMut.mutate({ keyPoolId: m.keyPoolId, mode: 'reset' })}
                        aria-label={t('resetCircuit')}
                      >
                        <RotateCcw className="h-3 w-3" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon-xs"
                        className="text-destructive hover:text-destructive"
                        onClick={() => {
                          void confirmDialog({ title: t('confirmRemoveMember') }).then((ok) => {
                            if (ok)
                              actMut.mutate({
                                url: `/api/admin/relay/channels/groups/${g.id}/members/${m.memberId}`,
                                method: 'DELETE',
                              })
                          })
                        }}
                        aria-label={t('remove')}
                      >
                        <Trash2 className="h-3 w-3" />
                      </Button>
                    </div>
                  ),
                },
              ]
              return (
                <Card key={g.id}>
                  <CardHeader className="pb-3">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex-1 min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <Checkbox
                            checked={selected.has(g.id)}
                            onCheckedChange={() => toggleSelect(g.id)}
                            aria-label={t('selectGroup', { name: g.name })}
                          />
                          <Button
                            size="icon-3xs"

                            onClick={() => setExpanded(isOpen ? null : g.id)}
                            aria-label={isOpen ? t('collapse') : t('expand')}
                            variant="icon-muted"
                          >
                            {isOpen ? <ChevronDown /> : <ChevronRight />}
                          </Button>
                          <CardTitle className="min-w-0 flex-1 truncate text-base">
                            {g.name}
                          </CardTitle>
                          <Badge variant="secondary" className="shrink-0 text-label">
                            {t(STRATEGY_KEYS[g.loadBalanceStrategy])}
                          </Badge>
                          <Badge variant="outline" className="shrink-0 text-label">
                            {t('priorityValue', { priority: g.priority })}
                          </Badge>
                          <Badge variant="outline" className="shrink-0 text-label">
                            {t('memberCount', { count: g.memberCount })}
                          </Badge>
                        </div>
                        {g.description && (
                          <CardDescription className="line-clamp-2 break-words">
                            {g.description}
                          </CardDescription>
                        )}
                      </div>
                      <div className="flex items-center gap-2">
                        <Switch
                          checked={g.enabled}
                          onCheckedChange={(c) =>
                            actMut.mutate({
                              url: `/api/admin/relay/channels/groups/${g.id}`,
                              method: 'PATCH',
                              body: { enabled: c },
                            })
                          }
                          aria-label={t('toggleEnabled')}
                        />
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          className="text-destructive hover:text-destructive"
                          onClick={() => {
                            void confirmDialog({
                              title: t('confirmDeleteGroup', { name: g.name }),
                            }).then((ok) => {
                              if (ok)
                                actMut.mutate({
                                  url: `/api/admin/relay/channels/groups/${g.id}`,
                                  method: 'DELETE',
                                })
                            })
                          }}
                          aria-label={t('delete')}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>
                  </CardHeader>
                  {isOpen && (
                    <CardContent className="pt-0">
                      <div className="ml-9 space-y-3">
                        <div className="flex flex-wrap items-center gap-2">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() =>
                              setAddForm({ groupId: g.id, keyPoolId: '', weight: '1' })
                            }
                          >
                            <Plus className="h-3 w-3" /> {t('addMember')}
                          </Button>
                          {st && (
                            <div className="flex items-center gap-1.5 text-label text-muted-foreground">
                              <span>{t('circuitLabel')}</span>
                              <Badge className={CIRCUIT_CLASS.closed}>
                                {t('circuitClosedCount', { count: st.circuitSummary.closed })}
                              </Badge>
                              <Badge className={CIRCUIT_CLASS.open}>
                                {t('circuitOpenCount', { count: st.circuitSummary.open })}
                              </Badge>
                              <Badge className={CIRCUIT_CLASS['half-open']}>
                                {t('circuitHalfOpenCount', { count: st.circuitSummary.halfOpen })}
                              </Badge>
                            </div>
                          )}
                        </div>
                        <DataTable
                          columns={memberColumns}
                          data={members}
                          rowKey={(m) => m.memberId}
                          emptyState={
                            <span className="text-muted-foreground">{t('noMembers')}</span>
                          }
                        />
                      </div>
                    </CardContent>
                  )}
                </Card>
              )
            })}
          </>
        )}
      </div>

      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t('createGroup')}</DialogTitle>
            <DialogDescription>{t('createGroupDesc')}</DialogDescription>
          </DialogHeader>
          <form onSubmit={submitCreate} className="space-y-3">
            <div className="space-y-1">
              <Label htmlFor="grp-name">{t('groupName')}</Label>
              <Input
                id="grp-name"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder={t('groupNamePlaceholder')}
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="grp-desc">{t('description')}</Label>
              <Input
                id="grp-desc"
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                placeholder={t('optional')}
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label>{t('loadStrategy')}</Label>
                <Select
                  value={form.strategy}
                  onValueChange={(v) => setForm({ ...form, strategy: v as Strategy })}
                >
                  <SelectTrigger className="h-8">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="weight">{t('strategyWeight')}</SelectItem>
                    <SelectItem value="round-robin">{t('strategyRoundRobin')}</SelectItem>
                    <SelectItem value="least-latency">{t('strategyLeastLatency')}</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <Label htmlFor="grp-priority">{t('priority')}</Label>
                <Input
                  id="grp-priority"
                  type="number"
                  value={form.priority}
                  onChange={(e) => setForm({ ...form, priority: e.target.value })}
                />
              </div>
            </div>
            <DialogFooter>
              <Button type="button" variant="tertiary" onClick={() => setCreateOpen(false)}>
                {t('cancel')}
              </Button>
              <Button type="submit" disabled={actMut.isPending}>
                {actMut.isPending && <Loader2 className="mr-1 h-3 w-3 animate-spin" />}{' '}
                {t('create')}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={addForm !== null} onOpenChange={(o) => !o && setAddForm(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t('addMemberTitle')}</DialogTitle>
            <DialogDescription>{t('addMemberDesc')}</DialogDescription>
          </DialogHeader>
          {addForm && (
            <form onSubmit={submitAddMember} className="space-y-3">
              <div className="space-y-1">
                <Label htmlFor="m-key">Key Pool ID (UUID)</Label>
                <Input
                  id="m-key"
                  value={addForm.keyPoolId}
                  onChange={(e) => setAddForm({ ...addForm, keyPoolId: e.target.value })}
                  placeholder="xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx"
                  className="font-mono text-label"
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="m-weight">{t('colWeight')}</Label>
                <Input
                  id="m-weight"
                  type="number"
                  min={1}
                  value={addForm.weight}
                  onChange={(e) => setAddForm({ ...addForm, weight: e.target.value })}
                />
              </div>
              <DialogFooter>
                <Button type="button" variant="tertiary" onClick={() => setAddForm(null)}>
                  {t('cancel')}
                </Button>
                <Button type="submit" disabled={actMut.isPending}>
                  {actMut.isPending && <Loader2 className="mr-1 h-3 w-3 animate-spin" />} {t('add')}
                </Button>
              </DialogFooter>
            </form>
          )}
        </DialogContent>
      </Dialog>

      {/* 2026-07-31 新增:连通性测试 Dialog */}
      <Dialog open={testTarget !== null} onOpenChange={(o) => !o && setTestTarget(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t('connectivityTest')}</DialogTitle>
            <DialogDescription>
              {testTarget ? t('testTargetDesc', { name: testTarget.name }) : t('testDesc')}
            </DialogDescription>
          </DialogHeader>
          {testTarget && (
            <form onSubmit={submitTest} className="space-y-3">
              <div className="space-y-1">
                <Label htmlFor="t-model">{t('colModel')}</Label>
                <Input
                  id="t-model"
                  value={testForm.model}
                  onChange={(e) => setTestForm({ ...testForm, model: e.target.value })}
                  placeholder={t('modelPlaceholder')}
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="t-prompt">Prompt</Label>
                <Input
                  id="t-prompt"
                  value={testForm.prompt}
                  onChange={(e) => setTestForm({ ...testForm, prompt: e.target.value })}
                  placeholder="hi"
                />
              </div>
              {testResult && (
                <div className="rounded-md bg-muted/30 p-3 text-label space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-muted-foreground">{t('resultStatus')}</span>
                    <Badge
                      className={
                        testResult.success
                          ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                          : 'bg-red-500/10 text-red-600 dark:text-red-400'
                      }
                    >
                      {testResult.success ? t('success') : t('failed')}
                    </Badge>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-muted-foreground">{t('resultLatency')}</span>
                    <span className="tabular-nums font-medium">{testResult.latencyMs}ms</span>
                  </div>
                  {testResult.success && (
                    <div className="flex items-center justify-between">
                      <span className="text-muted-foreground">Tokens</span>
                      <span className="tabular-nums font-medium">{testResult.tokensUsed}</span>
                    </div>
                  )}
                  {testResult.response && (
                    <div className="space-y-1 pt-1">
                      <span className="text-muted-foreground">{t('resultResponse')}</span>
                      <div className="max-h-32 overflow-auto rounded bg-background p-2 font-mono text-label leading-relaxed">
                        {testResult.response}
                      </div>
                    </div>
                  )}
                  {testResult.error && (
                    <div className="space-y-1 pt-1">
                      <span className="text-muted-foreground">{t('resultError')}</span>
                      <div className="rounded bg-red-500/5 p-2 font-mono text-label text-red-600 dark:text-red-400">
                        {testResult.error}
                      </div>
                    </div>
                  )}
                </div>
              )}
              <DialogFooter>
                <Button type="button" variant="tertiary" onClick={() => setTestTarget(null)}>
                  {t('close')}
                </Button>
                <Button type="submit" disabled={testChannelMut.isPending}>
                  {testChannelMut.isPending && <Loader2 className="mr-1 h-3 w-3 animate-spin" />}{' '}
                  {t('test')}
                </Button>
              </DialogFooter>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </AdminPageContainer>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
