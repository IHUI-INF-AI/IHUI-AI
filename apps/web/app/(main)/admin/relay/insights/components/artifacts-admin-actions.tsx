// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * Work › Artifacts 管理面板扩展对话框（2026-12-24 第 507 批）。
 *
 * 复用 /api/admin/relay/artifacts 系列接口，提供分享站点设置、内置类型模板新建与分享链接导入。
 */
import * as React from 'react'
import { useTranslations } from 'next-intl'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { X } from 'lucide-react'
import { toast } from 'sonner'

import { TapTarget, Loading, Button, Input, Label } from '@ihui/ui-react'
import {
  ARTIFACTS_ADMIN_QUERY_KEY,
  ARTIFACTS_SHARE_SITE_QUERY_KEY,
  ARTIFACTS_TYPES_QUERY_KEY,
  artifactsAdminRequest,
} from './artifacts-admin-helpers'

type TFn = (key: string, values?: Record<string, string | number>) => string

interface ShareSiteState {
  site: string
  configured: string
  envOverride: boolean
}

interface ArtifactTypeOption {
  id: string
  name: string
  description: string
  icon: string
  kind?: string
}

interface ArtifactTypesResponse {
  types: ArtifactTypeOption[]
  guide: string
}

interface CreateResult {
  id: string
  title: string
  version: number
  url: string
}

interface ImportResult {
  imported: boolean
  id: string
  title: string
  version: number
  url: string
}

interface DialogProps {
  onClose: () => void
}

function dialogBackdropClose(event: React.MouseEvent<HTMLDivElement>, onClose: () => void): void {
  if (event.target === event.currentTarget) onClose()
}

function useEscapeClose(onClose: () => void): void {
  React.useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])
}

function DialogHeader({
  title,
  hint,
  closeLabel,
  onClose,
}: {
  title: string
  hint?: string
  closeLabel: string
  onClose: () => void
}) {
  return (
    <div className="flex items-start justify-between gap-2">
      <div>
        <h4 className="text-body font-medium">{title}</h4>
        {hint && <p className="text-label text-muted-foreground">{hint}</p>}
      </div>
      <Button size="icon-xs" variant="ghost" onClick={onClose} aria-label={closeLabel}>
        <X className="h-3.5 w-3.5" aria-hidden />
      </Button>
    </div>
  )
}

export function ArtifactsShareSiteDialog({ onClose }: DialogProps) {
  const tr = useTranslations('admin.artifactsAdminActions') as unknown as TFn
  const qc = useQueryClient()
  const [value, setValue] = React.useState('')
  const initialized = React.useRef(false)
  useEscapeClose(onClose)

  const q = useQuery({
    queryKey: ARTIFACTS_SHARE_SITE_QUERY_KEY,
    queryFn: () => artifactsAdminRequest<ShareSiteState>('/api/admin/relay/artifacts/share-site'),
  })

  React.useEffect(() => {
    if (q.data && !initialized.current) {
      initialized.current = true
      setValue(q.data.configured || '')
    }
  }, [q.data])

  const saveMut = useMutation({
    mutationFn: (site: string) =>
      artifactsAdminRequest<ShareSiteState>('/api/admin/relay/artifacts/share-site', {
        method: 'POST',
        body: JSON.stringify({ site }),
      }),
    onSuccess: (out, site) => {
      toast.success(
        site.trim()
          ? tr('savedSite', { site: out.configured || out.site })
          : tr('clearedSite', { site: out.site }),
      )
      void qc.invalidateQueries({ queryKey: ARTIFACTS_SHARE_SITE_QUERY_KEY })
      onClose()
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : tr('saveFailed')),
  })

  const submit = (event: React.FormEvent) => {
    event.preventDefault()
    saveMut.mutate(value.trim())
  }

  return (
    <TapTarget asChild><div
      className="fixed inset-0 z-modal flex items-center justify-center bg-black/40 p-4"
      role="dialog"
      aria-modal="true"
      aria-label={tr('shareTitle')}
      onMouseDown={(e) => dialogBackdropClose(e, onClose)}
      data-testid="artifacts-share-site-dialog"
    >
      <form
        className="w-full max-w-md space-y-3 rounded-xl bg-background p-4 shadow-elevation-lg"
        onSubmit={submit}
      >
        <DialogHeader
          title={tr('shareTitle')}
          hint={tr('shareHint')}
          closeLabel={tr('closeShare')}
          onClose={onClose}
        />
        {q.isLoading ? (
          <div className="flex items-center justify-center py-4 text-label text-muted-foreground">
            <Loading iconOnly size="md" className="mr-2 h-4 w-4" />
            {tr('loadingConfig')}
          </div>
        ) : q.error ? (
          <div className="space-y-2 rounded-md bg-destructive-soft p-3">
            <p className="text-body text-destructive">
              {q.error instanceof Error ? q.error.message : tr('loadConfigFailed')}
            </p>
            <Button size="xs" variant="outline" onClick={() => void q.refetch()}>
              {tr('retry')}
            </Button>
          </div>
        ) : (
          <>
            <p className="rounded-lg bg-muted-soft p-2.5 text-label text-muted-foreground">
              {tr('currentSiteLabel')}
              <span className="text-foreground">{q.data?.site || tr('unset')}</span>
              {q.data?.envOverride && (
                <span className="mt-1 block text-destructive">{tr('envOverride')}</span>
              )}
            </p>
            <div className="space-y-1.5">
              <Label htmlFor="artifact-share-site-input">{tr('customBaseLabel')}</Label>
              <Input
                id="artifact-share-site-input"
                value={value}
                placeholder="https://share.example.com"
                autoFocus
                onChange={(e) => setValue(e.target.value)}
              />
              <p className="text-label text-muted-foreground">{tr('baseHint')}</p>
            </div>
            <div className="flex flex-wrap justify-end gap-2">
              <Button
                size="sm"
                variant="outline"
                type="button"
                onClick={() => saveMut.mutate('')}
                disabled={saveMut.isPending || !q.data?.configured}
                data-testid="artifacts-share-site-clear"
              >
                {tr('clearSaved')}
              </Button>
              <Button size="sm" variant="outline" type="button" onClick={onClose}>
                {tr('cancel')}
              </Button>
              <Button
                size="sm"
                type="submit"
                disabled={saveMut.isPending}
                data-testid="artifacts-share-site-save"
              >
                {saveMut.isPending ? tr('saving') : tr('save')}
              </Button>
            </div>
          </>
        )}
      </form>
    </div></TapTarget>
  )
}

export function ArtifactsNewDialog({ onClose }: DialogProps) {
  const tr = useTranslations('admin.artifactsAdminActions') as unknown as TFn
  const qc = useQueryClient()
  const [typeID, setTypeID] = React.useState('docs')
  const [title, setTitle] = React.useState('')
  const [description, setDescription] = React.useState('')
  useEscapeClose(onClose)

  const q = useQuery({
    queryKey: ARTIFACTS_TYPES_QUERY_KEY,
    queryFn: () => artifactsAdminRequest<ArtifactTypesResponse>('/api/admin/relay/artifacts/types'),
  })
  const types = React.useMemo(() => q.data?.types ?? [], [q.data?.types])
  const selected = types.find((t) => t.id === typeID) ?? types[0] ?? null

  const createMut = useMutation({
    mutationFn: () =>
      artifactsAdminRequest<CreateResult>('/api/admin/relay/artifacts/new', {
        method: 'POST',
        body: JSON.stringify({
          type: selected?.id || typeID,
          title: title.trim(),
          description: description.trim(),
        }),
      }),
    onSuccess: (out) => {
      toast.success(tr('createdToast', { title: out.title }))
      void qc.invalidateQueries({ queryKey: ARTIFACTS_ADMIN_QUERY_KEY })
      onClose()
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : tr('createFailed')),
  })

  const submit = (event: React.FormEvent) => {
    event.preventDefault()
    if (!selected) return
    createMut.mutate()
  }

  return (
    <TapTarget asChild><div
      className="fixed inset-0 z-modal flex items-center justify-center bg-black/40 p-4"
      role="dialog"
      aria-modal="true"
      aria-label={tr('newTitle')}
      onMouseDown={(e) => dialogBackdropClose(e, onClose)}
      data-testid="artifacts-new-dialog"
    >
      <form
        className="w-full max-w-lg space-y-3 rounded-xl bg-background p-4 shadow-elevation-lg"
        onSubmit={submit}
      >
        <DialogHeader
          title={tr('newTitle')}
          hint={tr('newHint')}
          closeLabel={tr('closeNew')}
          onClose={onClose}
        />
        {q.isLoading ? (
          <div className="flex items-center justify-center py-4 text-label text-muted-foreground">
            <Loading iconOnly size="md" className="mr-2 h-4 w-4" />
            {tr('loadingTypes')}
          </div>
        ) : q.error ? (
          <div className="space-y-2 rounded-md bg-destructive-soft p-3">
            <p className="text-body text-destructive">
              {q.error instanceof Error ? q.error.message : tr('loadTypesFailed')}
            </p>
            <Button size="xs" variant="outline" onClick={() => void q.refetch()}>
              {tr('retry')}
            </Button>
          </div>
        ) : (
          <>
            <div className="space-y-1.5">
              <Label>{tr('typeLabel')}</Label>
              <div className="flex flex-wrap gap-1.5" data-testid="artifacts-new-types">
                {types.map((t) => (
                  <Button
                    key={t.id}
                    size="xs"
                    type="button"
                    variant={selected?.id === t.id ? 'default' : 'outline'}
                    aria-pressed={selected?.id === t.id}
                    onClick={() => setTypeID(t.id)}
                    data-testid={`artifact-new-type-${t.id}`}
                  >
                    {t.name}
                  </Button>
                ))}
              </div>
              {selected && (
                <p className="text-label text-muted-foreground">{selected.description}</p>
              )}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="artifact-new-title">{tr('titleOptional')}</Label>
              <Input
                id="artifact-new-title"
                value={title}
                maxLength={200}
                placeholder={selected?.name || tr('titlePlaceholder')}
                onChange={(e) => setTitle(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="artifact-new-description">{tr('descOptional')}</Label>
              <Input
                id="artifact-new-description"
                value={description}
                maxLength={500}
                placeholder={tr('descPlaceholder')}
                onChange={(e) => setDescription(e.target.value)}
              />
            </div>
            <div className="flex flex-wrap justify-end gap-2">
              <Button size="sm" variant="outline" type="button" onClick={onClose}>
                {tr('cancel')}
              </Button>
              <Button
                size="sm"
                type="submit"
                disabled={!selected || createMut.isPending}
                data-testid="artifacts-new-submit"
              >
                {createMut.isPending ? tr('creating') : tr('create')}
              </Button>
            </div>
          </>
        )}
      </form>
    </div></TapTarget>
  )
}

export function ArtifactsImportDialog({ onClose }: DialogProps) {
  const tr = useTranslations('admin.artifactsAdminActions') as unknown as TFn
  const qc = useQueryClient()
  const [url, setUrl] = React.useState('')
  const [invite, setInvite] = React.useState('')
  useEscapeClose(onClose)

  const importMut = useMutation({
    mutationFn: () =>
      artifactsAdminRequest<ImportResult>('/api/admin/relay/artifacts/import', {
        method: 'POST',
        body: JSON.stringify({
          url: url.trim(),
          ...(invite.trim() ? { invite: invite.trim() } : {}),
        }),
      }),
    onSuccess: (out) => {
      toast.success(tr('importedToast', { title: out.title }))
      void qc.invalidateQueries({ queryKey: ARTIFACTS_ADMIN_QUERY_KEY })
      onClose()
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : tr('importFailed')),
  })

  const submit = (event: React.FormEvent) => {
    event.preventDefault()
    if (!url.trim()) return
    importMut.mutate()
  }

  return (
    <TapTarget asChild><div
      className="fixed inset-0 z-modal flex items-center justify-center bg-black/40 p-4"
      role="dialog"
      aria-modal="true"
      aria-label={tr('importTitle')}
      onMouseDown={(e) => dialogBackdropClose(e, onClose)}
      data-testid="artifacts-import-dialog"
    >
      <form
        className="w-full max-w-md space-y-3 rounded-xl bg-background p-4 shadow-elevation-lg"
        onSubmit={submit}
      >
        <DialogHeader
          title={tr('importTitle')}
          hint={tr('importHint')}
          closeLabel={tr('closeImport')}
          onClose={onClose}
        />
        <div className="space-y-1.5">
          <Label htmlFor="artifact-import-url">{tr('shareLink')}</Label>
          <Input
            id="artifact-import-url"
            value={url}
            placeholder="https://share.example.com/s/…"
            autoFocus
            onChange={(e) => setUrl(e.target.value)}
          />
          <p className="text-label text-muted-foreground">
            {tr('inviteBefore')}
            <code className="rounded bg-muted px-1">#invite=</code>
            {tr('inviteAfter')}
          </p>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="artifact-import-invite">{tr('inviteLabel')}</Label>
          <Input
            id="artifact-import-invite"
            value={invite}
            placeholder={tr('invitePlaceholder')}
            onChange={(e) => setInvite(e.target.value)}
          />
        </div>
        <div className="flex flex-wrap justify-end gap-2">
          <Button size="sm" variant="outline" type="button" onClick={onClose}>
            {tr('cancel')}
          </Button>
          <Button
            size="sm"
            type="submit"
            disabled={!url.trim() || importMut.isPending}
            data-testid="artifacts-import-submit"
          >
            {importMut.isPending ? tr('importing') : tr('importBtn')}
          </Button>
        </div>
      </form>
    </div></TapTarget>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
