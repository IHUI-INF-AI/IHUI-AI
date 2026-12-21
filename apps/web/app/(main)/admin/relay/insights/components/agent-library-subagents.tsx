// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE).
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
'use client'

import * as React from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Bot, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@ihui/ui-react'
import { AgentLibrarySubagentForm } from './agent-library-subagent-form'
import {
  LIBRARY_QUERY_KEY,
  libraryRequest,
  type LibraryStatus,
  type LibrarySubagent,
} from './agent-library-types'

export function AgentLibrarySubagents({
  status,
  onSaved,
}: {
  status: LibraryStatus
  onSaved: () => void
}) {
  const qc = useQueryClient()
  const [editing, setEditing] = React.useState<LibrarySubagent | null>(null)
  const [formKey, setFormKey] = React.useState(0)
  const subagents = status.subagents ?? []
  const refresh = () => {
    onSaved()
    void qc.invalidateQueries({ queryKey: LIBRARY_QUERY_KEY })
  }

  const removeMut = useMutation({
    mutationFn: async (name: string) =>
      libraryRequest(`/api/admin/relay/library/subagents/${encodeURIComponent(name)}`, {
        method: 'DELETE',
      }),
    onSuccess: () => {
      toast.success('子代理已从 Library 删除')
      setEditing(null)
      setFormKey((n) => n + 1)
      refresh()
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : '删除子代理失败'),
  })

  return (
    <section className="space-y-3" data-testid="agent-library-subagents">
      <div>
        <h3 className="flex items-center gap-1.5 text-body font-medium">
          <Bot className="h-4 w-4" aria-hidden />
          子代理 Subagents
        </h3>
        <p className="text-label text-muted-foreground">
          一次编写，按 Claude Code / Codex / OpenCode / Gemini CLI / Qwen Code
          各自原生格式写入；你手改过的文件不会被覆盖或删除。
        </p>
      </div>
      {subagents.length === 0 ? (
        <p className="text-label text-muted-foreground">还没有子代理。</p>
      ) : (
        <div className="space-y-2">
          {subagents.map((s) => (
            <div
              key={s.name}
              className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-muted/40 p-3"
            >
              <div className="min-w-0 space-y-0.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-body font-medium">{s.name}</span>
                  {s.model && (
                    <span className="rounded bg-muted px-2 py-0.5 text-label">{s.model}</span>
                  )}
                  {s.effort && (
                    <span className="rounded bg-muted px-2 py-0.5 text-label">{s.effort}</span>
                  )}
                </div>
                <p className="text-label text-muted-foreground">{s.description}</p>
                <p className="text-label text-muted-foreground">
                  {s.agents && s.agents.length > 0
                    ? `适用：${s.agents.join('、')}`
                    : '适用：全部 Agent'}
                </p>
              </div>
              <div className="flex items-center gap-1.5">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    setEditing(s)
                    setFormKey((n) => n + 1)
                  }}
                >
                  编辑
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => removeMut.mutate(s.name)}
                  disabled={removeMut.isPending}
                  aria-label={`删除子代理 ${s.name}`}
                >
                  <Trash2 className="h-4 w-4" aria-hidden />
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}
      <AgentLibrarySubagentForm
        key={`${editing?.name ?? 'new'}-${formKey}`}
        status={status}
        initial={editing}
        onDone={() => {
          setEditing(null)
          setFormKey((n) => n + 1)
        }}
      />
    </section>
  )
}
