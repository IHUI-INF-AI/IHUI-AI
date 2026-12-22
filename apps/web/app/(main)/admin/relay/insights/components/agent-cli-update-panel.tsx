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
  self: '厂商自更新',
  npm: 'npm',
  bun: 'bun',
  pnpm: 'pnpm',
  brew: 'Homebrew',
}

export function AgentCliUpdatePanel() {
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
      toast.success(`${res.agent.name} 已更新：${res.before || '未知'} → ${res.agent.version}`)
      return true
    } catch (e) {
      toast.error(e instanceof Error ? toUserFriendlyMessage(e) : `${agent.name} 更新失败`)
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
            Coding Agent CLI 版本与更新
            <span className="ml-2 text-label font-normal text-muted-foreground">
              平台独占：Web 管理端
            </span>
          </h3>
          <p className="text-label text-muted-foreground">
            检测本机各 Coding Agent 命令行程序的当前版本与最新版本，按原安装方式（厂商自更新 / npm /
            bun / pnpm / Homebrew）执行更新。 找不到程序或判断不出安装方式时只显示版本，不提供更新。
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {updatable.length > 0 && (
            <Button size="sm" onClick={() => void updateAll()} disabled={busy}>
              {bulkBusy ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
              ) : (
                <ArrowUpCircle className="h-4 w-4" aria-hidden />
              )}
              全部更新（{updatable.length}）
            </Button>
          )}
          <Button
            size="sm"
            variant="outline"
            onClick={() => void refreshAll()}
            disabled={q.isFetching}
          >
            <RefreshCw className={q.isFetching ? 'h-4 w-4 animate-spin' : 'h-4 w-4'} aria-hidden />
            刷新列表
          </Button>
        </div>
      </div>

      {q.isLoading ? (
        <p className="flex items-center gap-1.5 text-label text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
          正在检测本机 Coding Agent CLI 版本…
        </p>
      ) : q.error ? (
        <p className="rounded-md bg-destructive/5 p-3 text-body text-destructive">
          {q.error instanceof Error ? toUserFriendlyMessage(q.error) : '读取 Agent CLI 列表失败'}
        </p>
      ) : agents.length === 0 ? (
        <p className="text-label text-muted-foreground">
          本机没有检测到受支持的 Coding Agent 命令行程序（检查 PATH 或是否已安装 claude / codex /
          gemini 等）。
        </p>
      ) : (
        <div className="grid gap-2 min-[640px]:grid-cols-2">
          {agents.map((a) => {
            const run = runs[a.id]
            const isRunning = Boolean(run) || updatingId === a.id
            const viaText = VIA_LABEL[a.via] || '未知安装来源'
            const versionText = a.version || '版本未知'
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
                          不在 PATH
                        </span>
                      )}
                      {a.update && (
                        <span className="rounded-md bg-amber-500/10 px-1.5 py-0.5 text-label text-amber-600 dark:text-amber-400">
                          可更新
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
                        {isRunning ? '更新中…' : '更新'}
                      </Button>
                    ) : a.admin ? (
                      <span className="text-label text-muted-foreground">需管理员终端更新</span>
                    ) : a.latest && !a.update ? (
                      <span className="text-label text-muted-foreground">已是最新</span>
                    ) : null}
                  </div>
                  <p className="text-label">
                    <span className="font-medium">{versionText}</span>
                    {a.latest && a.update ? (
                      <span className="text-muted-foreground"> → {a.latest}</span>
                    ) : a.latest ? (
                      <span className="text-muted-foreground"> · 最新 {a.latest}</span>
                    ) : null}
                  </p>
                  <p className="truncate text-label text-muted-foreground" title={a.path}>
                    {a.path}
                  </p>
                  {a.command && (
                    <p className="break-all text-label text-muted-foreground">
                      更新命令：{a.command}
                    </p>
                  )}
                  {run && (
                    <p
                      className="text-label text-sky-600 dark:text-sky-400"
                      data-testid={`agent-cli-running-${a.id}`}
                    >
                      <Loader2 className="mr-1 inline h-3.5 w-3.5 animate-spin" aria-hidden />
                      {Math.max(0, Math.round(run.elapsedMs / 1000))} 秒 · {run.line || run.command}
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
