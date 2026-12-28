// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * Agent Library 面板（2026-12-21，对标 Magpie Library）。
 * 一次维护指令 / MCP 服务器 / 技能，应用时按 Claude Code、Codex、Gemini CLI、OpenCode、
 * Qwen Code 各自的原生格式写入；撤销只删除 Library 自己写入的受管块与登记条目。
 */
import { Eye } from '@/components/icons/lucide-safe'
import { toUserFriendlyMessage } from '@ihui/shared/utils'
import { useTranslations } from 'next-intl'
import * as React from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Library, Play, RefreshCw, Undo2 } from 'lucide-react'
import { toast } from '@/components/common/Toaster'
import { Loading, Button, Card, CardContent } from '@ihui/ui-react'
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
  const t = useTranslations('admin.agentLibraryPanel')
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
          title: t('unapplyTitle'),
          description: t('unapplyDesc'),
        })
        if (!ok) return null
      }
      const path =
        action === 'unapply' ? '/api/admin/relay/library/unapply' : '/api/admin/relay/library/apply'
      const label =
        action === 'preview' ? t('labelPreview') : action === 'apply' ? t('labelApply') : t('labelUnapply')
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
          ? t('doneChanged', { label: res.label, count: res.data.changed })
          : t('doneNoChange', { label: res.label })
      if (res.data.dryRun) toast.message(msg)
      else toast.success(msg)
      void qc.invalidateQueries({ queryKey: LIBRARY_QUERY_KEY })
    },
    onError: (e) => toast.error(e instanceof Error ? toUserFriendlyMessage(e) : t('opFailed')),
  })

  const busy = runMut.isPending

  return (
    <Card data-testid="agent-library-panel">
      <CardContent className="space-y-5 p-3 min-[640px]:p-4">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h2 className="flex items-center gap-2 text-title font-medium">
              <Library className="h-5 w-5" aria-hidden />
              {t('title')}
            </h2>
            <p className="page-subtitle">
              {t('desc')}
            </p>
          </div>
          <Button size="sm" variant="outline" onClick={() => q.refetch()} disabled={q.isFetching}>
            <RefreshCw className={q.isFetching ? 'h-4 w-4 animate-spin' : 'h-4 w-4'} aria-hidden />
            {t('refresh')}
          </Button>
        </div>

        {q.isLoading ? (
          <div className="flex items-center justify-center py-8 text-label text-muted-foreground">
            <Loading iconOnly size="md" className="mr-2 h-4 w-4" />
            {t('loading')}
          </div>
        ) : q.error ? (
          <p className="rounded-md bg-destructive/5 p-3 text-body text-destructive">
            {q.error instanceof Error ? toUserFriendlyMessage(q.error) : t('loadFailed')}
          </p>
        ) : status ? (
          <>
            <p className="truncate text-label text-muted-foreground">
              {t('libraryDir', { dir: status.libraryDir })}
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
                <h3 className="text-body font-medium">{t('applySection')}</h3>
                <p className="text-label text-muted-foreground">
                  {t('applySectionDesc')}
                </p>
              </div>
              <div className="flex flex-wrap gap-3">
                {status.targets.map((target) => (
                  <label key={target.id} className="inline-flex items-center gap-1.5 text-label">
                    <input
                      type="checkbox"
                      checked={selected.includes(target.id)}
                      onChange={() => toggleAgent(target.id)}
                      className="h-3.5 w-3.5"
                    />
                    <span>{target.label}</span>
                    <span className="text-muted-foreground">
                      {t('targetSummary', { mcp: target.applied.mcpServers.length, skills: target.applied.skills.length, subagents: Object.keys(target.applied.subagents ?? {}).length })}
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
                  {t('labelPreview')}
                </Button>
                <Button size="sm" onClick={() => runMut.mutate('apply')} disabled={busy}>
                  {busy ? (
                    <Loading iconOnly size="md" className="h-4 w-4" />
                  ) : (
                    <Play className="h-4 w-4" aria-hidden />
                  )}
                  {t('applySelected')}
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => runMut.mutate('unapply')}
                  disabled={busy}
                >
                  <Undo2 className="h-4 w-4" aria-hidden />
                  {t('unapplySelected')}
                </Button>
              </div>

              {result && (
                <div
                  className="space-y-2 rounded-lg bg-muted/40 p-3"
                  data-testid="agent-library-result"
                >
                  <p className="text-label font-medium">
                    {t('resultLine', { label: result.label, count: result.data.changed })}
                  </p>
                  {result.data.agents.map((a) => (
                    <div key={a.agent} className="text-label">
                      <span className="font-medium">{a.label}</span>
                      <span className="text-muted-foreground">
                        {' '}
                        {t('instructionsLine', { action: a.instructions.action })}
                        {a.mcp.entries.length > 0 &&
                          t('mcpFrag', { entries: a.mcp.entries.map((e) => `${e.name}(${e.action})`).join(t('enumSep')) }) }
                        {a.skills.entries.length > 0 &&
                          t('skillsFrag', { entries: a.skills.entries.map((e) => `${e.name}(${e.action})`).join(t('enumSep')) }) }
                        {a.subagents?.entries &&
                          a.subagents.entries.length > 0 &&
                          t('subagentsFrag', { entries: a.subagents.entries.map((e) => `${e.name}(${e.action})`).join(t('enumSep')) }) }
                      </span>
                      {a.notes.map((n) => (
                        <p key={n} className="text-muted-foreground">
                          {t('note', { note: n })}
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