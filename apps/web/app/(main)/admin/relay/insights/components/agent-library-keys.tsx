// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
'use client'

import { toUserFriendlyMessage } from '@ihui/shared/utils'
import { useTranslations } from 'next-intl'
import * as React from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { KeyRound, Plus, Router, Trash2 } from 'lucide-react'
import { toast } from '@/components/common/Toaster'
import { Loading, Button, Input, Label, Switch } from '@ihui/ui-react'
import {
  LIBRARY_QUERY_KEY,
  libraryRequest,
  type LibraryApiKey,
  type LibraryStatus,
} from './agent-library-types'
import { AgentLibraryCheckSetting } from './agent-library-check-setting'
import { confirmDialog } from '@/components/feedback'

const KEYS_QUERY_KEY = ['admin', 'relay', 'library', 'api-keys'] as const

export function AgentLibraryKeys({ status }: { status: LibraryStatus }) {
  const t = useTranslations('admin.relayAgentLibraryKeys')
  const tc = useTranslations('common')
  const qc = useQueryClient()
  const [label, setLabel] = React.useState('')
  const [scope, setScope] = React.useState<'local' | 'any'>('local')
  const [createdKey, setCreatedKey] = React.useState<string | null>(null)

  const keysQ = useQuery({
    queryKey: KEYS_QUERY_KEY,
    queryFn: () => libraryRequest<{ keys: LibraryApiKey[] }>('/api/admin/relay/library/api-keys'),
  })

  const hubMut = useMutation({
    mutationFn: async (on: boolean) =>
      libraryRequest('/api/admin/relay/library/settings/mcp-hub', {
        method: 'POST',
        body: JSON.stringify({ on }),
      }),
    onSuccess: (_d, on) => {
      toast.success(on ? t('hubOn') : t('hubOff'))
      void qc.invalidateQueries({ queryKey: LIBRARY_QUERY_KEY })
    },
    onError: (e) => toast.error(e instanceof Error ? toUserFriendlyMessage(e) : t('toggleFailed')),
  })

  const noTrackMut = useMutation({
    mutationFn: async (on: boolean) =>
      libraryRequest('/api/admin/relay/library/settings/mcp-no-track', {
        method: 'POST',
        body: JSON.stringify({ on }),
      }),
    onSuccess: (_d, on) => {
      toast.success(on ? t('noTrackOn') : t('noTrackOff'))
      void qc.invalidateQueries({ queryKey: LIBRARY_QUERY_KEY })
    },
    onError: (e) => toast.error(e instanceof Error ? toUserFriendlyMessage(e) : t('toggleFailed')),
  })

  const createMut = useMutation({
    mutationFn: async () =>
      libraryRequest<{ key: string; record: LibraryApiKey }>('/api/admin/relay/library/api-keys', {
        method: 'POST',
        body: JSON.stringify({ label: label.trim(), scope }),
      }),
    onSuccess: (res) => {
      setCreatedKey(res.key)
      setLabel('')
      toast.success(t('keyCreated'))
      void qc.invalidateQueries({ queryKey: KEYS_QUERY_KEY })
    },
    onError: (e) => toast.error(e instanceof Error ? toUserFriendlyMessage(e) : t('createFailed')),
  })

  const deleteMut = useMutation({
    mutationFn: async (id: string) =>
      libraryRequest(`/api/admin/relay/library/api-keys/${encodeURIComponent(id)}`, {
        method: 'DELETE',
      }),
    onSuccess: () => {
      toast.success(t('keyDeleted'))
      void qc.invalidateQueries({ queryKey: KEYS_QUERY_KEY })
    },
    onError: (e) => toast.error(e instanceof Error ? toUserFriendlyMessage(e) : t('deleteFailed')),
  })

  const keys = keysQ.data?.keys ?? []

  return (
    <section className="space-y-3" data-testid="agent-library-keys">
      <div className="space-y-2 rounded-lg bg-muted/30 p-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="flex items-center gap-1.5 text-body font-medium">
              <Router className="h-4 w-4" aria-hidden />
              {t('hubTitle')}
            </h3>
            <p className="text-label text-muted-foreground">
              {t('hubDescA')}
              <code className="mx-1">server__tool</code>
              {t('hubDescB')}
            </p>
          </div>
          <Switch
            checked={status.mcpHub === true}
            onCheckedChange={(on) => hubMut.mutate(on)}
            disabled={hubMut.isPending}
            aria-label={t('hubAria')}
          />
        </div>
        {status.mcpHub === true && (
          <p className="text-label text-muted-foreground">
            {t('hubEntryA')}
            <code>{(status.hubBaseUrl || 'http://127.0.0.1:8802') + '/mcp/magpie/hub'}</code>
            {t('hubEntryB')}
            <code>/mcp/magpie/hub/&lt;agent&gt;</code>
            {t('hubEntryC')}
          </p>
        )}
      </div>

      <div className="space-y-2 rounded-lg bg-muted/30 p-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-body font-medium">{t('noTrackTitle')}</h3>
            <p className="text-label text-muted-foreground">
              {t('noTrackA')}
              <code>DO_NOT_TRACK=1</code> {t('noTrackB')}
            </p>
          </div>
          <Switch
            checked={status.mcpNoTrack !== false}
            onCheckedChange={(on) => noTrackMut.mutate(on)}
            disabled={noTrackMut.isPending}
            aria-label={t('noTrackAria')}
          />
        </div>
      </div>

      <AgentLibraryCheckSetting status={status} />

      <div className="space-y-2 rounded-lg bg-muted/30 p-3">
        <div>
          <h3 className="flex items-center gap-1.5 text-body font-medium">
            <KeyRound className="h-4 w-4" aria-hidden />
            {t('keyTitle')}
          </h3>
          <p className="text-label text-muted-foreground">
            {t('keyDescA')}
            <code>/v1/magpie/admin/library/*</code>
            {t('keyDescB')}
          </p>
        </div>
        <div className="flex flex-wrap items-end gap-2">
          <div className="min-w-48 flex-1 space-y-1">
            <Label htmlFor="lib-key-label">{t('label')}</Label>
            <Input
              id="lib-key-label"
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              placeholder={t('labelPlaceholder')}
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor="lib-key-scope">{t('scope')}</Label>
            <select
              id="lib-key-scope"
              value={scope}
              onChange={(e) => setScope(e.target.value === 'any' ? 'any' : 'local')}
              className="h-9 rounded-lg border border-line-container bg-background px-2 text-label"
            >
              <option value="local">{t('scopeLocal')}</option>
              <option value="any">{t('scopeAny')}</option>
            </select>
          </div>
          <Button size="sm" onClick={() => createMut.mutate()} disabled={createMut.isPending}>
            {createMut.isPending ? (
              <Loading iconOnly size="md" className="h-4 w-4" />
            ) : (
              <Plus className="h-4 w-4" aria-hidden />
            )}
            {t('createKey')}
          </Button>
        </div>
        {createdKey && (
          <div
            className="space-y-1 rounded-md bg-background p-2"
            data-testid="agent-library-new-key"
          >
            <p className="text-label font-medium text-amber-600">{t('newKeyWarn')}</p>
            <code className="block break-all text-label">{createdKey}</code>
          </div>
        )}
        {keysQ.isLoading ? (
          <p className="text-label text-muted-foreground">{t('loadingKeys')}</p>
        ) : keys.length === 0 ? (
          <p className="text-label text-muted-foreground">{t('emptyKeys')}</p>
        ) : (
          <div className="space-y-2">
            {keys.map((k) => (
              <div
                key={k.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-md bg-background p-2"
              >
                <div className="text-label">
                  <span className="font-medium">{k.label || t('noLabel')}</span>
                  <span className="ml-2 text-muted-foreground">
                    {k.keyPrefix}•••• ·{' '}
                    {k.scope === 'any' ? t('scopeAnyShort') : t('scopeLocalShort')}
                    {t('createdPrefix')}
                    {k.createdAt.slice(0, 19).replace('T', ' ')}
                  </span>
                </div>
                <Button
                  size="icon-sm"
                  variant="ghost"
                  onClick={() => {
                    void confirmDialog({
                      title: tc('delete'),
                      content: tc('confirmIrreversibleDesc'),
                      confirmText: tc('delete'),
                      variant: 'danger',
                    }).then((ok) => {
                      if (ok) deleteMut.mutate(k.id)
                    })
                  }}
                  disabled={deleteMut.isPending}
                  aria-label={t('keyAria', { id: k.id })}
                >
                  <Trash2 className="h-4 w-4" aria-hidden />
                </Button>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  )
}
