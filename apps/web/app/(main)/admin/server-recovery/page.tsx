// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { useQuery } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { Activity, AlertTriangle, Loader2, RefreshCw, Server, Wrench } from 'lucide-react'

import { fetchApi } from '@/lib/api'
import { Badge, Button, Card, CardContent, CardHeader, CardTitle } from '@ihui/ui-react'
import { AdminPageContainer, AdminPageTitle } from '@/components/common'

interface InspectItem {
  name: string
  status: string
  registered: boolean | null
  missing: string[]
}

interface InspectCounts {
  total?: number
  ready?: number
  missingFile?: number
  noRef?: number
  readyNotRegistered?: number
}

interface InspectPayload {
  ok: boolean
  shell?: string
  summary?: {
    generatedAt?: string
    repoRoot?: string
    devenvRoot?: string
    services?: InspectCounts
    tasks?: InspectCounts
    apply?: { enabled?: boolean; counts?: Record<string, number> }
  }
  services?: InspectItem[]
  tasks?: InspectItem[]
}

function statusBadgeVariant(status: string): 'outline' | 'secondary' | 'destructive' {
  if (status === 'ready') return 'outline'
  if (status === 'no-ref') return 'secondary'
  return 'destructive'
}

export default function ServerRecoveryPage() {
  const t = useTranslations('admin.serverRecovery')
  const { data, isLoading, isFetching, error, refetch } = useQuery({
    queryKey: ['admin', 'server-recovery', 'inspect'],
    queryFn: async () => {
      const r = await fetchApi<InspectPayload>('/api/admin/server-recovery/inspect')
      if (!r.success) throw new Error(r.error || t('loadFailed'))
      return r.data
    },
    retry: false,
    staleTime: 0,
  })

  const summary = data?.summary
  const sv = summary?.services ?? {}
  const tk = summary?.tasks ?? {}
  const services = data?.services ?? []
  const tasks = data?.tasks ?? []
  const missingItems = [
    ...services.filter((x) => x.status === 'missing-file'),
    ...tasks.filter((x) => x.status === 'missing-file'),
  ]
  const unregistered = [
    ...services.filter((x) => x.status === 'ready' && x.registered === false),
    ...tasks.filter((x) => x.status === 'ready' && x.registered === false),
  ]
  const stats: { key: string; label: string; value: string; icon: React.ReactNode }[] = [
    {
      key: 'services',
      label: t('services'),
      value: `${sv.ready ?? 0} / ${sv.total ?? 0}`,
      icon: <Server className="h-4 w-4" aria-hidden />,
    },
    {
      key: 'tasks',
      label: t('tasks'),
      value: `${tk.ready ?? 0} / ${tk.total ?? 0}`,
      icon: <Activity className="h-4 w-4" aria-hidden />,
    },
    {
      key: 'missing',
      label: t('missingFile'),
      value: String((sv.missingFile ?? 0) + (tk.missingFile ?? 0)),
      icon: <AlertTriangle className="h-4 w-4" aria-hidden />,
    },
    {
      key: 'unregistered',
      label: t('readyNotRegistered'),
      value: String((sv.readyNotRegistered ?? 0) + (tk.readyNotRegistered ?? 0)),
      icon: <Wrench className="h-4 w-4" aria-hidden />,
    },
  ]

  return (
    <AdminPageContainer>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1">
          <AdminPageTitle>{t('title')}</AdminPageTitle>
          <p className="font-[weight:inherit] text-body text-muted-foreground">{t('subtitle')}</p>
        </div>
        <Button size="sm" variant="outline" onClick={() => void refetch()} disabled={isFetching}>
          <RefreshCw className="h-3.5 w-3.5" aria-hidden />
          <span>{t('refresh')}</span>
        </Button>
      </div>

      {error ? (
        <Card className="mt-4">
          <CardContent className="font-[weight:inherit] flex items-center justify-between gap-3 py-4 text-body text-red-600">
            <span>{error instanceof Error ? error.message : t('loadFailed')}</span>
            <Button size="2xs" variant="outline" onClick={() => void refetch()}>
              <span>{t('refresh')}</span>
            </Button>
          </CardContent>
        </Card>
      ) : null}

      {isLoading ? (
        <div className="font-[weight:inherit] flex items-center gap-2 py-10 text-body text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
          <span>{t('loading')}</span>
        </div>
      ) : data ? (
        <>
          <div className="mt-4 grid grid-cols-[repeat(auto-fit,minmax(min(100%,160px),1fr))] gap-3">
            {stats.map((s) => (
              <Card key={s.key}>
                <CardContent className="space-y-1 py-4">
                  <div className="font-[weight:inherit] flex items-center gap-1.5 text-label text-muted-foreground">
                    {s.icon}
                    <span>{s.label}</span>
                  </div>
                  <div className="text-display font-semibold tabular-nums">{s.value}</div>
                </CardContent>
              </Card>
            ))}
          </div>

          <Card className="mt-4">
            <CardHeader>
              <CardTitle className="text-base">{t('applyTitle')}</CardTitle>
            </CardHeader>
            <CardContent className="font-[weight:inherit] space-y-2 text-body text-muted-foreground">
              <p>{t('applyHint')}</p>
              <p>
                {t('generatedAt')}: {summary?.generatedAt || '—'}
              </p>
              <p className="break-all">
                {t('repoRoot')}: {summary?.repoRoot || '—'}
              </p>
              <p className="break-all">
                {t('devenvRoot')}: {summary?.devenvRoot || '—'}
              </p>
            </CardContent>
          </Card>

          <Card className="mt-4">
            <CardHeader>
              <CardTitle className="text-base">{t('missingItems')}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              {missingItems.length === 0 ? (
                <p className="font-[weight:inherit] text-body text-muted-foreground">{t('allGood')}</p>
              ) : (
                missingItems.map((item) => (
                  <div
                    key={`m-${item.name}`}
                    className="flex flex-wrap items-start justify-between gap-2 rounded-md border border-stroke-subtle p-2.5"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="text-body font-medium">{item.name}</div>
                      <div className="font-[weight:inherit] break-all text-label text-muted-foreground">
                        {item.missing.join(' ; ')}
                      </div>
                    </div>
                    <Badge variant={statusBadgeVariant(item.status)}>{item.status}</Badge>
                  </div>
                ))
              )}
            </CardContent>
          </Card>

          <Card className="mt-4">
            <CardHeader>
              <CardTitle className="text-base">{t('readyNotRegistered')}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              {unregistered.length === 0 ? (
                <p className="font-[weight:inherit] text-body text-muted-foreground">{t('allGood')}</p>
              ) : (
                unregistered.map((item) => (
                  <div
                    key={`u-${item.name}`}
                    className="font-[weight:inherit] flex items-center justify-between gap-2 rounded-md border border-stroke-subtle p-2.5 text-body"
                  >
                    <span className="min-w-0 truncate">{item.name}</span>
                    <Badge variant="secondary">{t('notRegistered')}</Badge>
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </>
      ) : null}
    </AdminPageContainer>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
