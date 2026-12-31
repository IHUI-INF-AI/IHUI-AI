// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toUserFriendlyMessage } from '@ihui/shared/utils'
import { useTranslations } from 'next-intl'
import * as React from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Download, Plus, Trash2 } from 'lucide-react'
import { toast } from '@/components/common/Toaster'
import { Loading, Button, Input, Label, Switch, Textarea } from '@ihui/ui-react'
import { libraryRequest, type LibraryStatus } from './agent-library-types'
import { makeLibraryRefreshHandler } from './agent-library-refresh'
import type { LibraryScanList, LibraryScanReport } from './agent-library-scan-types'
import { AgentLibraryScanSheet } from './agent-library-scan-sheet'
import { ScanLegend, ScanTags } from './agent-library-scan-ui'
import { confirmDialog } from '@/components/feedback'

export function AgentLibrarySkills({
  status,
  onSaved,
}: {
  status: LibraryStatus
  onSaved: () => void
}) {
  const t = useTranslations('admin.agentLibrarySkills')
  const tc = useTranslations('common')
  const qc = useQueryClient()
  const [name, setName] = React.useState('')
  const [description, setDescription] = React.useState('')
  const [content, setContent] = React.useState('')
  const [source, setSource] = React.useState('')
  const [scanView, setScanView] = React.useState<LibraryScanReport | null>(null)
  const scanQ = useQuery({
    queryKey: [
      'admin',
      'relay',
      'library',
      'scan',
      'skills',
      status.skills.map((s) => s.name).join(','),
    ],
    queryFn: () => libraryRequest<LibraryScanList>('/api/admin/relay/library/check/skills'),
    enabled: status.skillCheckOff !== true,
    staleTime: 30000,
  })
  const reportByName = new Map((scanQ.data?.items ?? []).map((r) => [r.name, r]))
  const hasWarnings = (scanQ.data?.items ?? []).some((r) => r.summary.warnings > 0)

  const refresh = makeLibraryRefreshHandler(qc, onSaved)

  const createMut = useMutation({
    mutationFn: async () =>
      libraryRequest('/api/admin/relay/library/skills', {
        method: 'POST',
        body: JSON.stringify({ name: name.trim(), description: description.trim(), content }),
      }),
    onSuccess: () => {
      toast.success(t('saved'))
      setName('')
      setDescription('')
      setContent('')
      refresh()
    },
    onError: (e) => toast.error(e instanceof Error ? toUserFriendlyMessage(e) : t('saveFailed')),
  })

  const installMut = useMutation({
    mutationFn: async () =>
      libraryRequest('/api/admin/relay/library/skills/install', {
        method: 'POST',
        body: JSON.stringify({ source: source.trim() }),
      }),
    onSuccess: () => {
      toast.success(t('installed'))
      setSource('')
      refresh()
    },
    onError: (e) => toast.error(e instanceof Error ? toUserFriendlyMessage(e) : t('installFailed')),
  })

  const toggleMut = useMutation({
    mutationFn: async (skill: { name: string; enabled?: boolean }) =>
      libraryRequest(`/api/admin/relay/library/skills/${encodeURIComponent(skill.name)}`, {
        method: 'PATCH',
        body: JSON.stringify({ enabled: skill.enabled === false }),
      }),
    onSuccess: refresh,
    onError: (e) => toast.error(e instanceof Error ? toUserFriendlyMessage(e) : t('toggleFailed')),
  })

  const removeMut = useMutation({
    mutationFn: async (skillName: string) =>
      libraryRequest(`/api/admin/relay/library/skills/${encodeURIComponent(skillName)}`, {
        method: 'DELETE',
      }),
    onSuccess: () => {
      toast.success(t('deleted'))
      refresh()
    },
    onError: (e) => toast.error(e instanceof Error ? toUserFriendlyMessage(e) : t('deleteFailed')),
  })

  return (
    <section className="space-y-3" data-testid="agent-library-skills">
      <div>
        <h3 className="text-body font-medium">{t('title')}</h3>
        <p className="text-label text-muted-foreground">{t('desc')}</p>
        <ScanLegend off={status.skillCheckOff === true} hasWarnings={hasWarnings} />
      </div>

      {status.skills.length === 0 ? (
        <p className="text-label text-muted-foreground">{t('empty')}</p>
      ) : (
        <div className="space-y-2">
          {status.skills.map((s) => (
            <div
              key={s.name}
              className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-muted-soft p-3"
            >
              <div className="min-w-0 space-y-0.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-body font-medium">{s.name}</span>
                  <ScanTags report={reportByName.get(s.name)} onOpen={setScanView} />
                  {s.enabled === false && (
                    <span className="rounded bg-warning-tint px-2 py-0.5 text-label text-amber-600">
                      {t('disabled')}
                    </span>
                  )}
                  {s.hasSource === false && (
                    <span className="rounded bg-danger-tint px-2 py-0.5 text-label text-red-600">
                      {t('sourceMissing')}
                    </span>
                  )}
                </div>
                <p className="text-label text-muted-foreground">{s.description || t('noDesc')}</p>
                {s.source && (
                  <p className="truncate text-label text-muted-foreground">
                    {t('sourceLabel', { source: s.source })}
                  </p>
                )}
              </div>
              <div className="flex items-center gap-1.5">
                <Switch
                  checked={s.enabled !== false}
                  onCheckedChange={() => toggleMut.mutate(s)}
                  aria-label={t('enableAria', { name: s.name })}
                />
                <Button
                  size="icon"
                  variant="ghost"
                  onClick={() => {
                    void confirmDialog({
                      title: tc('delete'),
                      content: tc('confirmIrreversibleDesc'),
                      confirmText: tc('delete'),
                      variant: 'danger',
                    }).then((ok) => {
                      if (ok) removeMut.mutate(s.name)
                    })
                  }}
                  aria-label={t('deleteAria', { name: s.name })}
                >
                  <Trash2 className="h-4 w-4" aria-hidden />
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="space-y-2 rounded-lg bg-muted-soft p-3">
        <p className="text-body font-medium">{t('createTitle')}</p>
        <div className="grid gap-2 min-[640px]:grid-cols-2">
          <div className="space-y-1">
            <Label htmlFor="lib-skill-name">{t('nameLabel')}</Label>
            <Input
              id="lib-skill-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={t('namePlaceholder')}
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor="lib-skill-description">{t('descLabel')}</Label>
            <Input
              id="lib-skill-description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder={t('descPlaceholder')}
            />
          </div>
        </div>
        <div className="space-y-1">
          <Label htmlFor="lib-skill-content">{t('contentLabel')}</Label>
          <Textarea
            id="lib-skill-content"
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder={t('contentPlaceholder')}
            className="min-h-20 w-full rounded-lg border border-line-container bg-background px-3 py-2 text-label focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-line-focus"
          />
        </div>
        <Button size="sm" onClick={() => createMut.mutate()} disabled={createMut.isPending}>
          {createMut.isPending ? (
            <Loading iconOnly size="md" className="h-4 w-4" />
          ) : (
            <Plus className="h-4 w-4" aria-hidden />
          )}
          {t('saveSkill')}
        </Button>
      </div>

      <div className="space-y-2 rounded-lg bg-muted-soft p-3">
        <p className="text-body font-medium">{t('installTitle')}</p>
        <div className="flex flex-wrap items-end gap-2">
          <div className="min-w-60 flex-1 space-y-1">
            <Label htmlFor="lib-skill-source">{t('sourceLabelInput')}</Label>
            <Input
              id="lib-skill-source"
              value={source}
              onChange={(e) => setSource(e.target.value)}
              placeholder="owner/repo"
            />
          </div>
          <Button
            size="sm"
            variant="outline"
            onClick={() => installMut.mutate()}
            disabled={installMut.isPending}
          >
            {installMut.isPending ? (
              <Loading iconOnly size="md" className="h-4 w-4" />
            ) : (
              <Download className="h-4 w-4" aria-hidden />
            )}
            {t('installSkill')}
          </Button>
        </div>
      </div>
      <AgentLibraryScanSheet report={scanView} onClose={() => setScanView(null)} />
    </section>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
