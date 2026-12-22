'use client'

import { toUserFriendlyMessage } from '@ihui/shared/utils'
import * as React from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Loader2, Plus, Save, Trash2 } from 'lucide-react'
import { toast } from '@/components/common/Toaster'
import { Button, Input, Label } from '@ihui/ui-react'
import {
  LIBRARY_QUERY_KEY,
  libraryRequest,
  type LibraryInstructionSet,
  type LibraryStatus,
} from './agent-library-types'

export function AgentLibraryInstructions({
  status,
  onSaved,
}: {
  status: LibraryStatus
  onSaved: () => void
}) {
  const qc = useQueryClient()
  const [shared, setShared] = React.useState(status.instructions.shared)
  const [sets, setSets] = React.useState<LibraryInstructionSet[]>(status.instructions.sets)

  React.useEffect(() => {
    setShared(status.instructions.shared)
    setSets(status.instructions.sets)
  }, [status.instructions.shared, status.instructions.sets])

  const saveMut = useMutation({
    mutationFn: async () =>
      libraryRequest('/api/admin/relay/library/instructions', {
        method: 'PUT',
        body: JSON.stringify({
          shared,
          sets: sets.map((s) => ({
            id: s.id.trim(),
            name: s.name.trim() || s.id.trim(),
            text: s.text,
            enabled: s.enabled !== false,
            agents: s.agents ?? [],
          })),
        }),
      }),
    onSuccess: () => {
      toast.success('指令已保存')
      onSaved()
      void qc.invalidateQueries({ queryKey: LIBRARY_QUERY_KEY })
    },
    onError: (e) => toast.error(e instanceof Error ? toUserFriendlyMessage(e) : '保存失败'),
  })

  const patchSet = (idx: number, patch: Partial<LibraryInstructionSet>) => {
    setSets((prev) => prev.map((s, i) => (i === idx ? { ...s, ...patch } : s)))
  }

  const toggleAgent = (idx: number, agentId: string) => {
    setSets((prev) =>
      prev.map((s, i) => {
        if (i !== idx) return s
        const cur = s.agents ?? []
        return {
          ...s,
          agents: cur.includes(agentId) ? cur.filter((a) => a !== agentId) : [...cur, agentId],
        }
      }),
    )
  }

  const addSet = () => {
    let n = sets.length + 1
    while (sets.some((s) => s.id === `set-${n}`)) n += 1
    setSets((prev) => [
      ...prev,
      { id: `set-${n}`, name: `指令集 ${n}`, text: '', enabled: true, agents: [] },
    ])
  }

  return (
    <section className="space-y-3" data-testid="agent-library-instructions">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-body font-medium">指令 Instructions</h3>
          <p className="text-label text-muted-foreground">
            共享指令对所有 Agent 生效；指令集可按 Agent 定向，只写入受管块，不覆盖你原有规则。
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button size="sm" variant="outline" onClick={addSet} type="button">
            <Plus className="h-4 w-4" aria-hidden />
            新增指令集
          </Button>
          <Button size="sm" onClick={() => saveMut.mutate()} disabled={saveMut.isPending}>
            {saveMut.isPending ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
            ) : (
              <Save className="h-4 w-4" aria-hidden />
            )}
            保存指令
          </Button>
        </div>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="lib-shared-instructions">共享指令</Label>
        <textarea
          id="lib-shared-instructions"
          value={shared}
          onChange={(e) => setShared(e.target.value)}
          placeholder="例如：所有项目先阅读 AGENTS.md，变更前先备份，回复保持中文。"
          className="min-h-24 w-full rounded-lg border border-line-container bg-background px-3 py-2 text-label outline-none focus:outline-2 focus:outline-line-focus"
        />
      </div>

      {sets.length === 0 ? (
        <p className="text-label text-muted-foreground">还没有定向指令集。</p>
      ) : (
        <div className="space-y-3">
          {sets.map((s, idx) => (
            <div key={idx} className="space-y-2 rounded-lg bg-muted/40 p-3">
              <div className="flex flex-wrap items-center gap-2">
                <Input
                  aria-label="指令集 id"
                  value={s.id}
                  onChange={(e) => patchSet(idx, { id: e.target.value })}
                  placeholder="id（字母数字）"
                  className="w-36"
                />
                <Input
                  aria-label="指令集名称"
                  value={s.name}
                  onChange={(e) => patchSet(idx, { name: e.target.value })}
                  placeholder="指令集名称"
                  className="w-44"
                />
                <Button
                  size="sm"
                  variant="ghost"
                  type="button"
                  onClick={() => setSets((prev) => prev.filter((_, i) => i !== idx))}
                  aria-label={`删除指令集 ${s.id}`}
                >
                  <Trash2 className="h-4 w-4" aria-hidden />
                </Button>
              </div>
              <textarea
                aria-label={`指令集 ${s.id} 内容`}
                value={s.text}
                onChange={(e) => patchSet(idx, { text: e.target.value })}
                placeholder="这段指令会追加给所选 Agent"
                className="min-h-16 w-full rounded-lg border border-line-container bg-background px-3 py-2 text-label outline-none focus:outline-2 focus:outline-line-focus"
              />
              <div className="flex flex-wrap items-center gap-3 text-label">
                <span className="text-muted-foreground">适用 Agent（不勾选 = 全部）：</span>
                {status.targets.map((t) => (
                  <label key={t.id} className="inline-flex items-center gap-1.5">
                    <input
                      type="checkbox"
                      checked={(s.agents ?? []).includes(t.id)}
                      onChange={() => toggleAgent(idx, t.id)}
                      className="h-3.5 w-3.5"
                    />
                    {t.label}
                  </label>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  )
}
