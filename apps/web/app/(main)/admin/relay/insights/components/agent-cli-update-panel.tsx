// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
/**
 * Coding Agent CLI 版本检测与更新面板（2026-12-22，第 244 批，对标 Magpie Agents kept current）。
 * 平台独占：Web 管理端（纯桌面运维后台；实际检测/更新逻辑全部在 scripts/relay-agent-config.mjs CLI）。
 */
'use client'

import { toUserFriendlyMessage } from '@ihui/shared/utils'
import * as React from 'react'
import { useTranslations } from 'next-intl'
import { useQuery } from '@tanstack/react-query'
import { ArrowUpCircle, Loader2, RefreshCw } from 'lucide-react'
import { toast } from '@/components/common/Toaster'
import { Button, Card, CardContent } from '@ihui/ui-react'
import { libraryRequest } from './agent-library-types'

interface AgentCliInfo {
  id: string
  name: string
  version: string
  latest: string
  via: string
  command: string
  update: boolean
  admin: boolean
  path: string
  offPath: boolean
}

interface CliRunInfo {
  id: string
  command: string
  line: string
  elapsedMs: number
}

const VIA_LABEL: Record<string, string> = {
  npm: 'npm',
  bun: 'bun',
  pnpm: 'pnpm',
  brew: 'Homebrew',
}

export function AgentCliUpdatePanel() {
  const t = useTranslations('admin.agentCliUpdatePanel')
  const [updatingId, setUpdatingId] = React.useState<string | null>(null)
  const [bulkBusy, setBulkBusy] = React.useState(false)
  const q = useQuery({
    queryKey: ['admin', 'relay', 'agent-config', 'cli'],
    queryFn: () => libraryRequest<{ list: AgentCliInfo[] }>('/api/admin/relay/agent-config/cli'),
    staleTime: 30000,
  })
  const runningQ = useQuery({
    queryKey: ['admin', 'relay', 'agent-config', 'cli-running'],
    queryFn: () =>
      libraryRequest<{ runs: Record<string, CliRunInfo> }>(
        '/api/admin/relay/agent-config/cli/running',
      ),
    refetchInterval: 1500,
    staleTime: 0,
  })
  const agents = q.data?.list ?? []
  const runs = runningQ.data?.runs ?? {}
  const busy = bulkBusy || updatingId !== null
  const updatable = agents.filter((a) => a.update && !a.admin)

  const refreshAll = async () => {
    await Promise.all([q.refetch(), runningQ.refetch()])
  }

  const runOne = async (agent: AgentCliInfo) => {
    setUpdatingId(agent.id)
    try {
      const res = await libraryRequest<{
        ok: boolean
        agent: AgentCliInfo
        before: string
        command: string
      }>(`/api/admin/relay/agent-config/cli/${encodeURIComponent(agent.id)}/update`, {
        method: 'POST',
      })
      toast.success(
        t('updated', {
          name: res.agent.name,
          before: res.before || t('unknown'),
          version: res.agent.version,
        }),
      )
      return true
    } catch (e) {
      toast.error(
        e instanceof Error ? toUserFriendlyMessage(e) : t('updateFailed', { name: agent.name }),
      )
      return false
    } finally {
      setUpdatingId(null)
      await q.refetch()
      await runningQ.refetch()
    }
  }

  const updateAll = async () => {
    if (bulkBusy || updatable.length === 0) return
    setBulkBusy(true)
    try {
      for (const agent of updatable) {
        await runOne(agent)
      }
    } finally {
      setBulkBusy(false)
    }
  }

  return (
    <section
      className="space-y-2 border-t border-line-divider pt-3"
      data-testid="agent-cli-update-panel"
      data-role="platform-exclusive-web-admin"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-body font-medium">
            {t('title')}
            <span className="ml-2 text-label font-normal text-muted-foreground">
              {t('platformOnly')}
            </span>
          </h3>
          <p className="text-label text-muted-foreground">{t('desc')}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {updatable.length > 0 && (
            <Button size="sm" onClick={() => void updateAll()} disabled={busy}>
              {bulkBusy ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
              ) : (
                <ArrowUpCircle className="h-4 w-4" aria-hidden />
              )}
              {t('updateAll', { count: updatable.length })}
            </Button>
          )}
          <Button
            size="sm"
            variant="outline"
            onClick={() => void refreshAll()}
            disabled={q.isFetching}
          >
            <RefreshCw className={q.isFetching ? 'h-4 w-4 animate-spin' : 'h-4 w-4'} aria-hidden />
            {t('refresh')}
          </Button>
        </div>
      </div>

      {q.isLoading ? (
        <p className="flex items-center gap-1.5 text-label text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
          {t('loading')}
        </p>
      ) : q.error ? (
        <p className="rounded-md bg-destructive/5 p-3 text-body text-destructive">
          {q.error instanceof Error ? toUserFriendlyMessage(q.error) : t('loadFailed')}
        </p>
      ) : agents.length === 0 ? (
        <p className="text-label text-muted-foreground">{t('empty')}</p>
      ) : (
        <div className="grid gap-2 min-[640px]:grid-cols-2">
          {agents.map((a) => {
            const run = runs[a.id]
            const isRunning = Boolean(run) || updatingId === a.id
            const viaText = a.via === 'self' ? t('viaSelf') : VIA_LABEL[a.via] || t('unknownSource')
            const versionText = a.version || t('unknownVersion')
            return (
              <Card key={a.id} data-testid={`agent-cli-${a.id}`}>
                <CardContent className="space-y-1.5 p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-body font-medium">{a.name}</span>
                      <span className="rounded-md bg-muted px-1.5 py-0.5 text-label text-muted-foreground">
                        {viaText}
                      </span>
                      {a.offPath && (
                        <span className="rounded-md bg-amber-500/10 px-1.5 py-0.5 text-label text-amber-600 dark:text-amber-400">
                          {t('offPath')}
                        </span>
                      )}
                      {a.update && (
                        <span className="rounded-md bg-amber-500/10 px-1.5 py-0.5 text-label text-amber-600 dark:text-amber-400">
                          {t('updatable')}
                        </span>
                      )}
                    </div>
                    {a.update && !a.admin ? (
                      <Button
                        size="sm"
                        variant="outline"
                        data-testid={`agent-cli-update-${a.id}`}
                        disabled={busy || Boolean(run)}
                        onClick={() => void runOne(a)}
                      >
                        {isRunning ? (
                          <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
                        ) : (
                          <ArrowUpCircle className="h-4 w-4" aria-hidden />
                        )}
                        {isRunning ? t('updating') : t('update')}
                      </Button>
                    ) : a.admin ? (
                      <span className="text-label text-muted-foreground">{t('adminRequired')}</span>
                    ) : a.latest && !a.update ? (
                      <span className="text-label text-muted-foreground">{t('upToDate')}</span>
                    ) : null}
                  </div>
                  <p className="text-label">
                    <span className="font-medium">{versionText}</span>
                    {a.latest && a.update ? (
                      <span className="text-muted-foreground"> → {a.latest}</span>
                    ) : a.latest ? (
                      <span className="text-muted-foreground">
                        {t('latestSuffix', { version: a.latest })}
                      </span>
                    ) : null}
                  </p>
                  <p className="truncate text-label text-muted-foreground" data-tooltip={a.path}>
                    {a.path}
                  </p>
                  {a.command && (
                    <p className="break-all text-label text-muted-foreground">
                      {t('updateCommand', { command: a.command })}
                    </p>
                  )}
                  {run && (
                    <p
                      className="text-label text-sky-600 dark:text-sky-400"
                      data-testid={`agent-cli-running-${a.id}`}
                    >
                      <Loader2 className="mr-1 inline h-3.5 w-3.5 animate-spin" aria-hidden />
                      {t('runningSeconds', {
                        seconds: Math.max(0, Math.round(run.elapsedMs / 1000)),
                      })}{' '}
                      · {run.line || run.command}
                    </p>
                  )}
                </CardContent>
              </Card>
            )
          })}
        </div>
      )}
    </section>
  )
}
