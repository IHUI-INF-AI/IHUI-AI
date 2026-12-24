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
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Loader2, X } from 'lucide-react'
import { toast } from 'sonner'

import { Button, Input, Label } from '@ihui/ui-react'
import {
  ARTIFACTS_ADMIN_QUERY_KEY,
  ARTIFACTS_SHARE_SITE_QUERY_KEY,
  ARTIFACTS_TYPES_QUERY_KEY,
  artifactsAdminRequest,
} from './artifacts-admin-helpers'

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
      <Button size="icon-3xs" variant="ghost" onClick={onClose} aria-label={closeLabel}>
        <X className="h-3.5 w-3.5" aria-hidden />
      </Button>
    </div>
  )
}

export function ArtifactsShareSiteDialog({ onClose }: DialogProps) {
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
          ? `已保存分享站点：${out.configured || out.site}`
          : `已清除保存的分享站点；当前生效地址：${out.site}`,
      )
      void qc.invalidateQueries({ queryKey: ARTIFACTS_SHARE_SITE_QUERY_KEY })
      onClose()
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : '保存分享站点失败'),
  })

  const submit = (event: React.FormEvent) => {
    event.preventDefault()
    saveMut.mutate(value.trim())
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="分享站点"
      onMouseDown={(e) => dialogBackdropClose(e, onClose)}
      data-testid="artifacts-share-site-dialog"
    >
      <form
        className="w-full max-w-md space-y-3 rounded-xl bg-background p-4 shadow-xl"
        onSubmit={submit}
      >
        <DialogHeader
          title="分享站点"
          hint="只影响此后新建的分享链接，已有链接地址不变。"
          closeLabel="关闭分享站点对话框"
          onClose={onClose}
        />
        {q.isLoading ? (
          <div className="flex items-center justify-center py-4 text-label text-muted-foreground">
            <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden />
            读取分享站点配置…
          </div>
        ) : q.error ? (
          <div className="space-y-2 rounded-md bg-destructive/5 p-3">
            <p className="text-body text-destructive">
              {q.error instanceof Error ? q.error.message : '读取分享站点配置失败'}
            </p>
            <Button size="xs" variant="outline" onClick={() => void q.refetch()}>
              重试
            </Button>
          </div>
        ) : (
          <>
            <p className="rounded-lg bg-muted/40 p-2.5 text-label text-muted-foreground">
              当前生效地址：<span className="text-foreground">{q.data?.site || '未设置'}</span>
              {q.data?.envOverride && (
                <span className="mt-1 block text-destructive">
                  当前由 MAGPIE_SHARE_SITE 环境变量覆盖，此处保存的值会在环境变量移除后生效。
                </span>
              )}
            </p>
            <div className="space-y-1.5">
              <Label htmlFor="artifact-share-site-input">自定义分享基础地址</Label>
              <Input
                id="artifact-share-site-input"
                value={value}
                placeholder="https://share.example.com"
                autoFocus
                onChange={(e) => setValue(e.target.value)}
              />
              <p className="text-label text-muted-foreground">
                填 https 基础地址；本机或局域网调试可用 http。留空表示回落本部署公共地址。
              </p>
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
                清除保存值
              </Button>
              <Button size="sm" variant="outline" type="button" onClick={onClose}>
                取消
              </Button>
              <Button
                size="sm"
                type="submit"
                disabled={saveMut.isPending}
                data-testid="artifacts-share-site-save"
              >
                {saveMut.isPending ? '保存中…' : '保存'}
              </Button>
            </div>
          </>
        )}
      </form>
    </div>
  )
}

export function ArtifactsNewDialog({ onClose }: DialogProps) {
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
      toast.success(`已创建制品「${out.title}」`)
      void qc.invalidateQueries({ queryKey: ARTIFACTS_ADMIN_QUERY_KEY })
      onClose()
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : '创建制品失败'),
  })

  const submit = (event: React.FormEvent) => {
    event.preventDefault()
    if (!selected) return
    createMut.mutate()
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="从模板新建制品"
      onMouseDown={(e) => dialogBackdropClose(e, onClose)}
      data-testid="artifacts-new-dialog"
    >
      <form
        className="w-full max-w-lg space-y-3 rounded-xl bg-background p-4 shadow-xl"
        onSubmit={submit}
      >
        <DialogHeader
          title="从模板新建制品"
          hint="复用内置类型模板的推荐能力、图标与起始页面。"
          closeLabel="关闭新建制品对话框"
          onClose={onClose}
        />
        {q.isLoading ? (
          <div className="flex items-center justify-center py-4 text-label text-muted-foreground">
            <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden />
            读取内置类型…
          </div>
        ) : q.error ? (
          <div className="space-y-2 rounded-md bg-destructive/5 p-3">
            <p className="text-body text-destructive">
              {q.error instanceof Error ? q.error.message : '读取内置类型失败'}
            </p>
            <Button size="xs" variant="outline" onClick={() => void q.refetch()}>
              重试
            </Button>
          </div>
        ) : (
          <>
            <div className="space-y-1.5">
              <Label>类型</Label>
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
              <Label htmlFor="artifact-new-title">标题（可选）</Label>
              <Input
                id="artifact-new-title"
                value={title}
                maxLength={200}
                placeholder={selected?.name || '留空使用类型默认标题'}
                onChange={(e) => setTitle(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="artifact-new-description">描述（可选）</Label>
              <Input
                id="artifact-new-description"
                value={description}
                maxLength={500}
                placeholder="留空使用类型默认描述"
                onChange={(e) => setDescription(e.target.value)}
              />
            </div>
            <div className="flex flex-wrap justify-end gap-2">
              <Button size="sm" variant="outline" type="button" onClick={onClose}>
                取消
              </Button>
              <Button
                size="sm"
                type="submit"
                disabled={!selected || createMut.isPending}
                data-testid="artifacts-new-submit"
              >
                {createMut.isPending ? '创建中…' : '创建'}
              </Button>
            </div>
          </>
        )}
      </form>
    </div>
  )
}

export function ArtifactsImportDialog({ onClose }: DialogProps) {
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
      toast.success(`已导入制品「${out.title}」`)
      void qc.invalidateQueries({ queryKey: ARTIFACTS_ADMIN_QUERY_KEY })
      onClose()
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : '导入分享失败'),
  })

  const submit = (event: React.FormEvent) => {
    event.preventDefault()
    if (!url.trim()) return
    importMut.mutate()
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="导入分享制品"
      onMouseDown={(e) => dialogBackdropClose(e, onClose)}
      data-testid="artifacts-import-dialog"
    >
      <form
        className="w-full max-w-md space-y-3 rounded-xl bg-background p-4 shadow-xl"
        onSubmit={submit}
      >
        <DialogHeader
          title="导入分享制品"
          hint="从分享链接下载内容包，导入为本机新的独立制品。"
          closeLabel="关闭导入分享对话框"
          onClose={onClose}
        />
        <div className="space-y-1.5">
          <Label htmlFor="artifact-import-url">分享链接</Label>
          <Input
            id="artifact-import-url"
            value={url}
            placeholder="https://share.example.com/s/…"
            autoFocus
            onChange={(e) => setUrl(e.target.value)}
          />
          <p className="text-label text-muted-foreground">
            可直接粘贴带 <code className="rounded bg-muted px-1">#invite=</code> 的邀请链接。
          </p>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="artifact-import-invite">邀请令牌（可选）</Label>
          <Input
            id="artifact-import-invite"
            value={invite}
            placeholder="单独提供邀请令牌时填写"
            onChange={(e) => setInvite(e.target.value)}
          />
        </div>
        <div className="flex flex-wrap justify-end gap-2">
          <Button size="sm" variant="outline" type="button" onClick={onClose}>
            取消
          </Button>
          <Button
            size="sm"
            type="submit"
            disabled={!url.trim() || importMut.isPending}
            data-testid="artifacts-import-submit"
          >
            {importMut.isPending ? '导入中…' : '导入'}
          </Button>
        </div>
      </form>
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
