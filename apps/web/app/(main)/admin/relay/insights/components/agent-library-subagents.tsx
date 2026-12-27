// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE).
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
'use client'

import { toUserFriendlyMessage } from '@ihui/shared/utils'
import * as React from 'react'
import { useTranslations } from 'next-intl'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Bot, Trash2 } from 'lucide-react'
import { toast } from '@/components/common/Toaster'
import { Button } from '@ihui/ui-react'
import { AgentLibrarySubagentForm } from './agent-library-subagent-form'
import {
  libraryRequest,
  type LibraryStatus,
  type LibrarySubagent,
} from './agent-library-types'
import { makeLibraryRefreshHandler } from './agent-library-refresh'
import type { LibraryScanList, LibraryScanReport } from './agent-library-scan-types'
import { AgentLibraryScanSheet } from './agent-library-scan-sheet'
import { ScanLegend, ScanTags } from './agent-library-scan-ui'
import { confirmDialog } from '@/components/feedback'

type TFn = (key: string, values?: Record<string, string | number>) => string
export function AgentLibrarySubagents({
  status,
  onSaved,
}: {
  status: LibraryStatus
  onSaved: () => void
}) {
  const t = useTranslations('admin.agentLibrarySubagents') as unknown as TFn
  const tc = useTranslations('common')
  const qc = useQueryClient()
  const [editing, setEditing] = React.useState<LibrarySubagent | null>(null)
  const [formKey, setFormKey] = React.useState(0)
  const [scanView, setScanView] = React.useState<LibraryScanReport | null>(null)
  const subagents = status.subagents ?? []
  const scanQ = useQuery({
    queryKey: [
      'admin',
      'relay',
      'library',
      'scan',
      'subagents',
      subagents.map((s) => s.name).join(','),
    ],
    queryFn: () => libraryRequest<LibraryScanList>('/api/admin/relay/library/check/subagents'),
    enabled: status.skillCheckOff !== true,
    staleTime: 30000,
  })
  const reportByName = new Map((scanQ.data?.items ?? []).map((r) => [r.name, r]))
  const hasWarnings = (scanQ.data?.items ?? []).some((r) => r.summary.warnings > 0)
  const refresh = makeLibraryRefreshHandler(qc, onSaved)

  const removeMut = useMutation({
    mutationFn: async (name: string) =>
      libraryRequest(`/api/admin/relay/library/subagents/${encodeURIComponent(name)}`, {
        method: 'DELETE',
      }),
    onSuccess: () => {
      toast.success(t('deleted'))
      setEditing(null)
      setFormKey((n) => n + 1)
      refresh()
    },
    onError: (e) => toast.error(e instanceof Error ? toUserFriendlyMessage(e) : t('deleteFailed')),
  })

  return (
    <section className="space-y-3" data-testid="agent-library-subagents">
      <div>
        <h3 className="flex items-center gap-1.5 text-body font-medium">
          <Bot className="h-4 w-4" aria-hidden />
          {t('title')}
        </h3>
        <p className="text-label text-muted-foreground">
          {t('desc')}
        </p>
        <ScanLegend off={status.skillCheckOff === true} hasWarnings={hasWarnings} />
      </div>
      {subagents.length === 0 ? (
        <p className="text-label text-muted-foreground">{t('empty')}</p>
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
                  <ScanTags report={reportByName.get(s.name)} onOpen={setScanView} />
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
                    ? t('appliesTo', { list: s.agents.join(t('listSep')) })
                    : t('appliesAll')}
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
                  {t('edit')}
                </Button>
                <Button
                  size="sm"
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
                  disabled={removeMut.isPending}
                  aria-label={t('deleteAria', { name: s.name })}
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
      <AgentLibraryScanSheet report={scanView} onClose={() => setScanView(null)} />
    </section>
  )
}