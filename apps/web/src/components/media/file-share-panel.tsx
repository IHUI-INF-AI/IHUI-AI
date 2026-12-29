// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { useTranslations } from 'next-intl'
import { Copy, Link2, Trash2 } from 'lucide-react'
import { fetchApi } from '@/lib/api'
import { Loading, Button, NativeSelect, Input } from '@ihui/ui-react'
import { toast } from '@/components/common'
import { formatDateTimeWithSeconds } from '@/lib/format'

interface ShareRow {
  id: string
  shareToken: string
  permissions: string
  expiresAt: string | null
  createdAt: string
  hasPassword?: boolean
}

function shareUrlOf(token: string): string {
  const origin = typeof window === 'undefined' ? '' : window.location.origin
  return `${origin}/api/files/shared/${encodeURIComponent(token)}/page`
}

type SharePermission = 'view' | 'edit'
type ShareExpiry = 'never' | '1d' | '7d' | '30d'

const SHARE_EXPIRY_DAYS: Record<Exclude<ShareExpiry, 'never'>, number> = {
  '1d': 1,
  '7d': 7,
  '30d': 30,
}

interface MemberRow {
  id: string
  userId: string | null
  username: string
  nickname: string
  role: 'viewer' | 'editor' | 'manager'
  createdAt: string
}

/** 协作成员区：按用户名加成员并指定 viewer/editor 角色，可移除（复用 /api/files/:id/members）。 */
function FileMembersSection({ fileId }: { fileId: string }) {
  const [members, setMembers] = React.useState<MemberRow[] | null>(null)
  const [username, setUsername] = React.useState('')
  const [role, setRole] = React.useState<'viewer' | 'editor' | 'manager'>('viewer')
  const [busy, setBusy] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)

  const load = React.useCallback(async (): Promise<void> => {
    try {
      const res = await fetchApi<{ members?: MemberRow[] }>(
        `/api/files/${encodeURIComponent(fileId)}/members`,
      )
      if (!res.success) throw new Error(res.error || 'MEMBERS_FAILED')
      setMembers(res.data?.members ?? [])
    } catch (e) {
      setMembers([])
      setError(e instanceof Error ? e.message : '加载协作成员失败')
    }
  }, [fileId])

  React.useEffect(() => {
    void load()
  }, [load])

  const addMember = async (): Promise<void> => {
    const name = username.trim()
    if (!name || busy) return
    setBusy(true)
    setError(null)
    try {
      const res = await fetchApi<{ member?: MemberRow }>(
        `/api/files/${encodeURIComponent(fileId)}/members`,
        { method: 'POST', body: JSON.stringify({ username: name, role }) },
      )
      if (!res.success) throw new Error(res.error || '添加成员失败')
      setUsername('')
      await load()
    } catch (e) {
      setError(e instanceof Error ? e.message : '添加成员失败')
    } finally {
      setBusy(false)
    }
  }

  const removeMember = async (memberId: string): Promise<void> => {
    setBusy(true)
    setError(null)
    try {
      const res = await fetchApi<{ deleted?: boolean }>(
        `/api/files/${encodeURIComponent(fileId)}/members/${encodeURIComponent(memberId)}`,
        { method: 'DELETE' },
      )
      if (!res.success) throw new Error(res.error || '移除成员失败')
      await load()
    } catch (e) {
      setError(e instanceof Error ? e.message : '移除成员失败')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="mt-4 flex flex-col gap-2 border-t border-line-container pt-4" data-testid="file-members-section">
      <div className="text-label font-medium text-foreground">协作成员</div>
      <div className="flex flex-wrap items-center gap-2">
        <Input
          aria-label="成员用户名"
          data-testid="file-members-username"
          placeholder="输入用户名"
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          className="h-8 w-40 text-body"
        />
        <NativeSelect
          aria-label="成员角色"
          data-testid="file-members-role"
          className="w-auto"
          value={role}
          onChange={(e) =>
            setRole(
              e.target.value === 'manager'
                ? 'manager'
                : e.target.value === 'editor'
                  ? 'editor'
                  : 'viewer',
            )
          }
        >
          <option value="viewer">只读</option>
          <option value="editor">可编辑</option>
          <option value="manager">可管理成员</option>
        </NativeSelect>
        <Button size="sm" data-testid="file-members-add" disabled={busy || !username.trim()} onClick={() => void addMember()}>
          添加成员
        </Button>
      </div>
      {error ? <div className="text-label text-destructive">{error}</div> : null}
      {members === null ? (
        <div className="flex items-center justify-center py-3">
          <Loading iconOnly size="md" className="h-4 w-4" />
        </div>
      ) : members.length === 0 ? (
        <div className="py-2 text-label text-muted-foreground">还没有协作成员</div>
      ) : (
        <ul className="space-y-1">
          {members.map((member) => (
            <li
              key={member.id}
              className="flex items-center justify-between gap-2 rounded-md border border-line-container bg-background px-3 py-1.5"
            >
              <span className="truncate text-label text-foreground">
                {member.nickname || member.username}
                <span className="ml-2 text-muted-foreground">
                  {member.role === 'manager' ? '可管理成员' : member.role === 'editor' ? '可编辑' : '只读'}
                </span>
              </span>
              <Button
                variant="ghost"
                size="icon-2xs"
                aria-label="移除成员"
                disabled={busy}
                onClick={() => void removeMember(member.id)}
              >
                <Trash2 className="h-3.5 w-3.5" />
              </Button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

/**
 * 文件分享管理面板：列出当前用户为工作区文件创建的分享链接，可新建、复制、撤销。
 * 只消费 /api/files/:id/shares 与既有 create/delete 端点，不另起分享体系。
 */
export function FileSharePanel({ fileId }: { fileId: string }) {
  const t = useTranslations('docs.projectFiles')
  const [rows, setRows] = React.useState<ShareRow[] | null>(null)
  const [failed, setFailed] = React.useState(false)
  const [busy, setBusy] = React.useState(false)
  const [revoking, setRevoking] = React.useState<string | null>(null)
  const [permission, setPermission] = React.useState<SharePermission>('view')
  const [expiry, setExpiry] = React.useState<ShareExpiry>('never')
  const [password, setPassword] = React.useState('')

  const load = React.useCallback(async (): Promise<ShareRow[]> => {
    const res = await fetchApi<{ shares?: ShareRow[] }>(
      `/api/files/${encodeURIComponent(fileId)}/shares`,
    )
    if (!res.success) throw new Error(res.error || 'SHARES_FAILED')
    return res.data?.shares ?? []
  }, [fileId])

  React.useEffect(() => {
    let cancelled = false
    setRows(null)
    setFailed(false)
    void load()
      .then((list) => {
        if (!cancelled) setRows(list)
      })
      .catch(() => {
        if (!cancelled) setFailed(true)
      })
    return () => {
      cancelled = true
    }
  }, [load])

  const copy = async (token: string): Promise<void> => {
    const link = shareUrlOf(token)
    try {
      await navigator.clipboard.writeText(link)
      toast.success(t('shareCopied'))
    } catch {
      toast.success(t('shareLinkReady', { url: link }))
    }
  }

  const create = async (): Promise<void> => {
    if (busy) return
    setBusy(true)
    try {
      const expiresAt =
        expiry === 'never'
          ? undefined
          : new Date(Date.now() + SHARE_EXPIRY_DAYS[expiry] * 86_400_000).toISOString()
      const trimmedPassword = password.trim()
      const res = await fetchApi<{ share?: ShareRow }>(
        `/api/files/${encodeURIComponent(fileId)}/share`,
        {
          method: 'POST',
          body: JSON.stringify({
            permissions: permission,
            expiresAt,
            ...(trimmedPassword ? { password: trimmedPassword } : {}),
          }),
        },
      )
      if (!res.success || !res.data?.share) {
        toast.error(res.error || t('shareFailed'))
        return
      }
      const share = res.data.share
      setRows((prev) => [share, ...(prev ?? [])])
      setPassword('')
      await copy(share.shareToken)
    } finally {
      setBusy(false)
    }
  }

  const revoke = async (id: string): Promise<void> => {
    if (revoking) return
    setRevoking(id)
    try {
      const res = await fetchApi<{ deleted?: boolean }>(
        `/api/files/shares/${encodeURIComponent(id)}`,
        { method: 'DELETE' },
      )
      if (!res.success) {
        toast.error(res.error || t('shareRevokeFailed'))
        return
      }
      setRows((prev) => (prev ?? []).filter((row) => row.id !== id))
      toast.success(t('shareRevoked'))
    } finally {
      setRevoking(null)
    }
  }

  return (
    <div data-testid="file-share-panel" className="min-h-0 overflow-y-auto px-4 py-3">
      <div className="mb-3 flex items-center justify-between gap-2">
        <div className="text-label font-medium text-foreground">{t('sharePanelTitle')}</div>
        <Button
          size="sm"
          onClick={() => void create()}
          disabled={busy}
          data-testid="file-share-create"
          className="gap-1.5"
        >
          {busy ? (
            <Loading iconOnly size="md" className="h-4 w-4" />
          ) : (
            <Link2 className="h-4 w-4" />
          )}
          {t('shareCreate')}
        </Button>
      </div>
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <NativeSelect
          aria-label={t('sharePermission')}
          data-testid="file-share-permission"
          className="w-auto"
          value={permission}
          onChange={(e) => setPermission(e.target.value === 'edit' ? 'edit' : 'view')}
        >
          <option value="view">{t('sharePermView')}</option>
          <option value="edit">{t('sharePermEdit')}</option>
        </NativeSelect>
        <NativeSelect
          aria-label={t('shareExpiry')}
          data-testid="file-share-expiry"
          className="w-auto"
          value={expiry}
          onChange={(e) => setExpiry(e.target.value as ShareExpiry)}
        >
          <option value="never">{t('shareExpiryNever')}</option>
          <option value="1d">{t('shareExpiry1d')}</option>
          <option value="7d">{t('shareExpiry7d')}</option>
          <option value="30d">{t('shareExpiry30d')}</option>
        </NativeSelect>
        <Input
          type="password"
          aria-label={t('sharePasswordLabel')}
          data-testid="file-share-password"
          placeholder={t('sharePasswordPlaceholder')}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className="h-8 w-44 text-body"
        />
      </div>
      {failed ? (
        <div className="py-6 text-center text-label text-muted-foreground">{t('shareFailed')}</div>
      ) : rows === null ? (
        <div className="flex items-center justify-center py-6">
          <Loading iconOnly size="md" className="h-4 w-4" />
        </div>
      ) : rows.length === 0 ? (
        <div className="py-6 text-center text-label text-muted-foreground">{t('shareEmpty')}</div>
      ) : (
        <ul className="space-y-2">
          {rows.map((row) => (
            <li
              key={row.id}
              className="flex items-center justify-between gap-2 rounded-md border border-line-container bg-background px-3 py-2"
            >
              <div className="min-w-0">
                <div className="truncate font-mono text-label text-foreground">
                  {shareUrlOf(row.shareToken)}
                </div>
                <div className="text-size-badge text-muted-foreground">
                  {row.permissions === 'edit' ? t('sharePermEdit') : t('sharePermView')} ·{' '}
                  {row.expiresAt
                    ? t('shareExpiryUntil', { time: formatDateTimeWithSeconds(row.expiresAt) })
                    : t('shareExpiryNever')}{' '}
                  · {formatDateTimeWithSeconds(row.createdAt)}
                  {row.hasPassword ? ` · ${t('shareHasPassword')}` : ''}
                </div>
              </div>
              <div className="flex shrink-0 items-center gap-1">
                <Button
                  variant="ghost"
                  size="icon-2xs"
                  onClick={() => void copy(row.shareToken)}
                  aria-label={t('shareCopy')}
                  data-testid="file-share-copy"
                >
                  <Copy className="h-3.5 w-3.5" />
                </Button>
                <Button
                  variant="ghost"
                  size="icon-2xs"
                  onClick={() => void revoke(row.id)}
                  disabled={revoking === row.id}
                  aria-label={t('shareRevoke')}
                  data-testid="file-share-revoke"
                  className="text-muted-foreground hover:text-destructive"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}
      <FileMembersSection fileId={fileId} />
    </div>
  )
}
