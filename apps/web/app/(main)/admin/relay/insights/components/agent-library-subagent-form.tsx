// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
'use client'

import { toUserFriendlyMessage } from '@ihui/shared/utils'
import * as React from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Loader2, Plus } from 'lucide-react'
import { toast } from '@/components/common/Toaster'
import { Button, Input, Label } from '@ihui/ui-react'
import {
  LIBRARY_QUERY_KEY,
  libraryRequest,
  type LibraryStatus,
  type LibrarySubagent,
} from './agent-library-types'

const EFFORTS = ['', 'low', 'medium', 'high', 'xhigh', 'max']
const EMPTY = {
  name: '',
  description: '',
  prompt: '',
  model: '',
  effort: '',
  skills: '',
  mcp: '',
  agents: [] as string[],
}

export function AgentLibrarySubagentForm({
  status,
  initial,
  onDone,
}: {
  status: LibraryStatus
  initial: LibrarySubagent | null
  onDone: () => void
}) {
  const qc = useQueryClient()
  const [form, setForm] = React.useState(() => ({
    ...EMPTY,
    ...(initial
      ? {
          name: initial.name,
          description: initial.description,
          prompt: initial.prompt,
          model: initial.model ?? '',
          effort: initial.effort ?? '',
          skills: (initial.skills ?? []).join(', '),
          mcp: (initial.mcp ?? []).join(', '),
          agents: initial.agents ?? [],
        }
      : {}),
  }))
  const set = (patch: Partial<typeof EMPTY>) => setForm((cur) => ({ ...cur, ...patch }))

  const saveMut = useMutation({
    mutationFn: async () => {
      const payload: LibrarySubagent = {
        name: form.name.trim(),
        description: form.description.trim(),
        prompt: form.prompt.trim(),
        ...(form.model.trim() ? { model: form.model.trim() } : {}),
        ...(form.effort ? { effort: form.effort as LibrarySubagent['effort'] } : {}),
        skills: form.skills
          .split(/[,，\s]+/)
          .map((s) => s.trim())
          .filter(Boolean),
        mcp: form.mcp
          .split(/[,，\s]+/)
          .map((s) => s.trim())
          .filter(Boolean),
        enabled: true,
        agents: form.agents,
      }
      return libraryRequest('/api/admin/relay/library/subagents', {
        method: 'POST',
        body: JSON.stringify(payload),
      })
    },
    onSuccess: () => {
      toast.success('子代理已保存到 Library')
      onDone()
      void qc.invalidateQueries({ queryKey: LIBRARY_QUERY_KEY })
    },
    onError: (e) => toast.error(e instanceof Error ? toUserFriendlyMessage(e) : '保存子代理失败'),
  })

  const toggleAgent = (id: string) =>
    setForm((cur) => ({
      ...cur,
      agents: cur.agents.includes(id) ? cur.agents.filter((a) => a !== id) : [...cur.agents, id],
    }))

  return (
    <div className="space-y-2 rounded-lg bg-muted/30 p-3">
      <p className="text-body font-medium">
        {initial ? `编辑子代理：${initial.name}` : '新建子代理'}
      </p>
      <div className="grid gap-2 min-[640px]:grid-cols-2">
        <div className="space-y-1">
          <Label htmlFor="lib-subagent-name">名称（小写字母/数字/连字符）</Label>
          <Input
            id="lib-subagent-name"
            value={form.name}
            onChange={(e) => set({ name: e.target.value })}
            placeholder="例如 reviewer"
          />
        </div>
        <div className="space-y-1">
          <Label htmlFor="lib-subagent-model">模型（可选）</Label>
          <Input
            id="lib-subagent-model"
            value={form.model}
            onChange={(e) => set({ model: e.target.value })}
            placeholder="opus / sonnet / provider/model"
          />
        </div>
      </div>
      <div className="space-y-1">
        <Label htmlFor="lib-subagent-desc">描述</Label>
        <Input
          id="lib-subagent-desc"
          value={form.description}
          onChange={(e) => set({ description: e.target.value })}
          placeholder="一句话说明这个子代理负责什么"
        />
      </div>
      <div className="space-y-1">
        <Label htmlFor="lib-subagent-prompt">提示词</Label>
        <textarea
          id="lib-subagent-prompt"
          value={form.prompt}
          onChange={(e) => set({ prompt: e.target.value })}
          placeholder="写下角色、工作步骤与输出要求"
          className="min-h-20 w-full rounded-lg border border-line-container bg-background px-3 py-2 text-label"
        />
      </div>
      <div className="grid gap-2 min-[640px]:grid-cols-3">
        <div className="space-y-1">
          <Label htmlFor="lib-subagent-effort">推理强度</Label>
          <select
            id="lib-subagent-effort"
            value={form.effort}
            onChange={(e) => set({ effort: e.target.value })}
            className="h-9 w-full rounded-lg border border-line-container bg-background px-2 text-label"
          >
            {EFFORTS.map((v) => (
              <option key={v} value={v}>
                {v || '默认'}
              </option>
            ))}
          </select>
        </div>
        <div className="space-y-1">
          <Label htmlFor="lib-subagent-skills">关联技能（逗号分隔）</Label>
          <Input
            id="lib-subagent-skills"
            value={form.skills}
            onChange={(e) => set({ skills: e.target.value })}
            placeholder="helper, review"
          />
        </div>
        <div className="space-y-1">
          <Label htmlFor="lib-subagent-mcp">关联 MCP（逗号分隔）</Label>
          <Input
            id="lib-subagent-mcp"
            value={form.mcp}
            onChange={(e) => set({ mcp: e.target.value })}
            placeholder="docs, github"
          />
        </div>
      </div>
      <div className="space-y-1">
        <Label>适用 Agent（不选 = 全部）</Label>
        <div className="flex flex-wrap gap-3">
          {status.targets.map((t) => (
            <label key={t.id} className="inline-flex items-center gap-1.5 text-label">
              <input
                type="checkbox"
                checked={form.agents.includes(t.id)}
                onChange={() => toggleAgent(t.id)}
                className="h-3.5 w-3.5"
              />
              {t.label}
            </label>
          ))}
        </div>
      </div>
      <div className="flex flex-wrap gap-2">
        <Button size="sm" onClick={() => saveMut.mutate()} disabled={saveMut.isPending}>
          {saveMut.isPending ? (
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
          ) : (
            <Plus className="h-4 w-4" aria-hidden />
          )}
          保存子代理
        </Button>
        {initial && (
          <Button size="sm" variant="outline" onClick={onDone}>
            取消编辑
          </Button>
        )}
      </div>
    </div>
  )
}
