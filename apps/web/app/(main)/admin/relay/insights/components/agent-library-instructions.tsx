// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toUserFriendlyMessage } from '@ihui/shared/utils'
import * as React from 'react'
import { useTranslations } from 'next-intl'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Plus, Save, Trash2 } from 'lucide-react'
import { toast } from '@/components/common/Toaster'
import { Loading, Button, Input, Label, Textarea } from '@ihui/ui-react'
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
  const t = useTranslations('admin.agentLibraryInstructions')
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
      toast.success(t('saved'))
      onSaved()
      void qc.invalidateQueries({ queryKey: LIBRARY_QUERY_KEY })
    },
    onError: (e) => toast.error(e instanceof Error ? toUserFriendlyMessage(e) : t('saveFailed')),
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
      { id: `set-${n}`, name: t('defaultSetName', { n }), text: '', enabled: true, agents: [] },
    ])
  }

  return (
    <section className="space-y-3" data-testid="agent-library-instructions">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-body font-medium">{t('title')}</h3>
          <p className="text-label text-muted-foreground">{t('desc')}</p>
        </div>
        <div className="flex items-center gap-2">
          <Button size="sm" variant="outline" onClick={addSet} type="button">
            <Plus className="h-4 w-4" aria-hidden />
            {t('addSet')}
          </Button>
          <Button size="sm" onClick={() => saveMut.mutate()} disabled={saveMut.isPending}>
            {saveMut.isPending ? (
              <Loading iconOnly size="md" className="h-4 w-4" />
            ) : (
              <Save className="h-4 w-4" aria-hidden />
            )}
            {t('save')}
          </Button>
        </div>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="lib-shared-instructions">{t('sharedLabel')}</Label>
        <Textarea
          id="lib-shared-instructions"
          value={shared}
          onChange={(e) => setShared(e.target.value)}
          placeholder={t('sharedPlaceholder')}
          className="min-h-24 w-full rounded-md border border-line-container bg-background px-3 py-2 text-label outline-none focus:outline-2 focus:outline-line-focus"
        />
      </div>

      {sets.length === 0 ? (
        <p className="text-label text-muted-foreground">{t('empty')}</p>
      ) : (
        <div className="space-y-3">
          {sets.map((s, idx) => (
            <div key={idx} className="space-y-2 rounded-lg bg-muted/40 p-3">
              <div className="flex flex-wrap items-center gap-2">
                <Input
                  aria-label={t('setIdAria')}
                  value={s.id}
                  onChange={(e) => patchSet(idx, { id: e.target.value })}
                  placeholder={t('setIdPlaceholder')}
                  className="w-36"
                />
                <Input
                  aria-label={t('setNameAria')}
                  value={s.name}
                  onChange={(e) => patchSet(idx, { name: e.target.value })}
                  placeholder={t('setNamePlaceholder')}
                  className="w-44"
                />
                <Button
                  size="icon-sm"
                  variant="ghost"
                  type="button"
                  onClick={() => setSets((prev) => prev.filter((_, i) => i !== idx))}
                  aria-label={t('deleteSetAria', { id: s.id })}
                >
                  <Trash2 className="h-4 w-4" aria-hidden />
                </Button>
              </div>
              <Textarea
                aria-label={t('setTextAria', { id: s.id })}
                value={s.text}
                onChange={(e) => patchSet(idx, { text: e.target.value })}
                placeholder={t('setTextPlaceholder')}
                className="min-h-16 w-full rounded-md border border-line-container bg-background px-3 py-2 text-label outline-none focus:outline-2 focus:outline-line-focus"
              />
              <div className="flex flex-wrap items-center gap-3 text-label">
                <span className="text-muted-foreground">{t('agentsLabel')}</span>
                {status.targets.map((target) => (
                  <label key={target.id} className="inline-flex items-center gap-1.5">
                    <input
                      type="checkbox"
                      checked={(s.agents ?? []).includes(target.id)}
                      onChange={() => toggleAgent(idx, target.id)}
                      className="h-3.5 w-3.5"
                    />
                    {target.label}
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
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
