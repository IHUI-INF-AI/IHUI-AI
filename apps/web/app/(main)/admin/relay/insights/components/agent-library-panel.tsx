// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * Agent Library 面板（2026-12-21，对标 Magpie Library）。
 * 一次维护指令 / MCP 服务器 / 技能，应用时按 Claude Code、Codex、Gemini CLI、OpenCode、
 * Qwen Code 各自的原生格式写入；撤销只删除 Library 自己写入的受管块与登记条目。
 */
import { toUserFriendlyMessage } from '@ihui/shared/utils'
import * as React from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Eye, Library, Loader2, Play, RefreshCw, Undo2 } from 'lucide-react'
import { toast } from '@/components/common/Toaster'
import { Button, Card, CardContent } from '@ihui/ui-react'
import { useConfirm } from '@/hooks/use-confirm'
import { AgentLibraryInstructions } from './agent-library-instructions'
import { AgentLibraryKeys } from './agent-library-keys'
import { AgentLibraryMarket } from './agent-library-market'
import { AgentLibraryRemoteMarket } from './agent-library-remote-market'
import { AgentLibraryMcp } from './agent-library-mcp'
import { AgentLibrarySkillSync } from './agent-library-skill-sync'
import { AgentLibrarySkills } from './agent-library-skills'
import { AgentLibraryPluginsCheck } from './agent-library-plugins-check'
import { AgentLibrarySubagents } from './agent-library-subagents'
import {
  LIBRARY_QUERY_KEY,
  libraryRequest,
  type LibraryApplyResult,
  type LibraryStatus,
} from './agent-library-types'

export function AgentLibraryPanel() {
  const qc = useQueryClient()
  const { confirm, ConfirmDialogRenderer } = useConfirm()
  const [picked, setPicked] = React.useState<string[] | null>(null)
  const [result, setResult] = React.useState<{ label: string; data: LibraryApplyResult } | null>(
    null,
  )

  const q = useQuery({
    queryKey: LIBRARY_QUERY_KEY,
    queryFn: () => libraryRequest<LibraryStatus>('/api/admin/relay/library'),
  })

  const status = q.data
  const selected = picked ?? status?.targets.map((t) => t.id) ?? []

  const toggleAgent = (id: string) => {
    const cur = selected
    setPicked(cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id])
  }

  const runMut = useMutation({
    mutationFn: async (action: 'preview' | 'apply' | 'unapply') => {
      if (action === 'unapply') {
        const ok = await confirm({
          title: '撤销 Library 写入',
          description:
            '只会移除 Library 写入的指令受管块、MCP 条目与技能目录，不会改动你原有配置。确定继续吗？',
        })
        if (!ok) return null
      }
      const path =
        action === 'unapply' ? '/api/admin/relay/library/unapply' : '/api/admin/relay/library/apply'
      const label =
        action === 'preview' ? '写入预演' : action === 'apply' ? '应用到 Agent' : '撤销写入'
      const data = await libraryRequest<LibraryApplyResult>(path, {
        method: 'POST',
        body: JSON.stringify({ agents: selected, dryRun: action === 'preview' }),
      })
      return { label, data }
    },
    onSuccess: (res) => {
      if (!res) return
      setResult(res)
      const msg =
        res.data.changed > 0
          ? `${res.label}完成：预计/实际变更 ${res.data.changed} 处`
          : `${res.label}完成：没有需要变更的内容`
      if (res.data.dryRun) toast.message(msg)
      else toast.success(msg)
      void qc.invalidateQueries({ queryKey: LIBRARY_QUERY_KEY })
    },
    onError: (e) => toast.error(e instanceof Error ? toUserFriendlyMessage(e) : '操作失败'),
  })

  const busy = runMut.isPending

  return (
    <Card data-testid="agent-library-panel">
      <CardContent className="space-y-5 p-3 min-[640px]:p-4">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h2 className="flex items-center gap-2 text-title font-medium">
              <Library className="h-5 w-5" aria-hidden />
              Agent Library（指令 / MCP / 技能 / 子代理）
            </h2>
            <p className="page-subtitle">
              一次维护指令、MCP 服务器、技能与子代理，按各 Agent 原生格式写入；撤销只删除 Library
              自己写入的内容。下方还提供技能自动更新、MCP router、Library 专用 Key 与本地市场。
            </p>
          </div>
          <Button size="sm" variant="outline" onClick={() => q.refetch()} disabled={q.isFetching}>
            <RefreshCw className={q.isFetching ? 'h-4 w-4 animate-spin' : 'h-4 w-4'} aria-hidden />
            刷新
          </Button>
        </div>

        {q.isLoading ? (
          <div className="flex items-center justify-center py-8 text-label text-muted-foreground">
            <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden />
            读取 Library 中…
          </div>
        ) : q.error ? (
          <p className="rounded-md bg-destructive/5 p-3 text-body text-destructive">
            {q.error instanceof Error ? toUserFriendlyMessage(q.error) : '读取 Library 失败'}
          </p>
        ) : status ? (
          <>
            <p className="truncate text-label text-muted-foreground">
              Library 目录：{status.libraryDir}
            </p>
            <AgentLibraryInstructions status={status} onSaved={() => undefined} />
            <AgentLibraryMcp status={status} onSaved={() => undefined} />
            <AgentLibrarySkills status={status} onSaved={() => undefined} />
            <AgentLibraryPluginsCheck status={status} />
            <AgentLibrarySkillSync status={status} />
            <AgentLibrarySubagents status={status} onSaved={() => undefined} />
            <AgentLibraryKeys status={status} />
            <AgentLibraryMarket />
            <AgentLibraryRemoteMarket />

            <section className="space-y-3" data-testid="agent-library-apply">
              <div>
                <h3 className="text-body font-medium">应用到 Agent</h3>
                <p className="text-label text-muted-foreground">
                  选择目标 Agent 后预演或写入；冲突条目会跳过并给出说明。
                </p>
              </div>
              <div className="flex flex-wrap gap-3">
                {status.targets.map((t) => (
                  <label key={t.id} className="inline-flex items-center gap-1.5 text-label">
                    <input
                      type="checkbox"
                      checked={selected.includes(t.id)}
                      onChange={() => toggleAgent(t.id)}
                      className="h-3.5 w-3.5"
                    />
                    <span>{t.label}</span>
                    <span className="text-muted-foreground">
                      （受管 MCP {t.applied.mcpServers.length} / 技能 {t.applied.skills.length} /
                      子代理 {Object.keys(t.applied.subagents ?? {}).length}）
                    </span>
                  </label>
                ))}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => runMut.mutate('preview')}
                  disabled={busy}
                >
                  <Eye className="h-4 w-4" aria-hidden />
                  写入预演
                </Button>
                <Button size="sm" onClick={() => runMut.mutate('apply')} disabled={busy}>
                  {busy ? (
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
                  ) : (
                    <Play className="h-4 w-4" aria-hidden />
                  )}
                  应用到所选 Agent
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => runMut.mutate('unapply')}
                  disabled={busy}
                >
                  <Undo2 className="h-4 w-4" aria-hidden />
                  撤销所选 Agent
                </Button>
              </div>

              {result && (
                <div
                  className="space-y-2 rounded-lg bg-muted/40 p-3"
                  data-testid="agent-library-result"
                >
                  <p className="text-label font-medium">
                    {result.label}：变更 {result.data.changed} 处
                  </p>
                  {result.data.agents.map((a) => (
                    <div key={a.agent} className="text-label">
                      <span className="font-medium">{a.label}</span>
                      <span className="text-muted-foreground">
                        {' '}
                        指令 {a.instructions.action}
                        {a.mcp.entries.length > 0 &&
                          `；MCP ${a.mcp.entries.map((e) => `${e.name}(${e.action})`).join('、')}`}
                        {a.skills.entries.length > 0 &&
                          `；技能 ${a.skills.entries.map((e) => `${e.name}(${e.action})`).join('、')}`}
                        {a.subagents?.entries &&
                          a.subagents.entries.length > 0 &&
                          `；子代理 ${a.subagents.entries.map((e) => `${e.name}(${e.action})`).join('、')}`}
                      </span>
                      {a.notes.map((n) => (
                        <p key={n} className="text-muted-foreground">
                          注：{n}
                        </p>
                      ))}
                    </div>
                  ))}
                </div>
              )}
            </section>
          </>
        ) : null}
      </CardContent>
      <ConfirmDialogRenderer />
    </Card>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
