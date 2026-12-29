// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toUserFriendlyMessage, toFriendlyOr } from '@ihui/shared/utils'

import * as React from 'react'
import { RowDeleteButton } from '@/components/common/row-delete-button'
import { confirmDialog } from '@/components/feedback'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useLocale, useTranslations } from 'next-intl'
import { useAuthGate } from '@/hooks/use-auth-gate'
import { AuthGatePrompt, Empty, PageShell } from '@/components/common'
import { Users, Plus, Pencil, UserPlus, Shield, UsersRound } from 'lucide-react'
import { ChevronDown } from '@/components/icons/lucide-safe'

import { apiOrThrow } from '@/lib/api'
import { formatDate } from '@/lib/date-utils'
import { cn } from '@/lib/utils'
import { Alert } from '@/components/feedback'
import { AiAlert } from '@/components/ai/ai-assist'
import {
  Loading,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Input,
  Label,
  StatusPill,
} from '@ihui/ui-react'

// =============================================================================
// 类型定义(与 apps/api/src/routes/groups.ts 的 userGroups 表结构对应)
// =============================================================================

interface Group {
  id: string
  name: string
  type: string
  description?: string | null
  ownerId: string | null
  memberCount: number
  status: 'active' | 'disabled'
  createdAt: string
  updatedAt: string
}

interface GroupListData {
  list: Group[]
}

interface GroupMember {
  id: string
  groupId: string
  userId: string
  role: string
  createdAt: string
  name?: string | null
  avatar?: string | null
}

interface FeedbackState {
  type: 'success' | 'danger'
  message: string
}

// =============================================================================
// API 辅助
// =============================================================================

function jsonOptions(method: string, body: unknown): RequestInit {
  return {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  }
}

// =============================================================================
// 成员管理面板
// 后端已有 GET /:id/members 与 DELETE /:id/members/:userId，展示真实成员并支持移除
// =============================================================================

function MemberPanel({ group }: { group: Group }) {
  const t = useTranslations('eduAi.groups')
  const queryClient = useQueryClient()

  const [userId, setUserId] = React.useState('')
  const [error, setError] = React.useState('')
  const [success, setSuccess] = React.useState(false)

  const membersQuery = useQuery({
    queryKey: ['groups', group.id, 'members'],
    queryFn: async () => {
      const data = await apiOrThrow<{ list?: GroupMember[] }>(`/api/groups/${group.id}/members`)
      return data.list ?? []
    },
  })
  const members = membersQuery.data ?? []

  const addMember = useMutation({
    mutationFn: async (id: string) => {
      await apiOrThrow<{ member: GroupMember }>(
        `/api/groups/${group.id}/members`,
        jsonOptions('POST', { userId: id }),
      )
    },
    onSuccess: () => {
      setUserId('')
      setSuccess(true)
      queryClient.invalidateQueries({ queryKey: ['groups'] })
      queryClient.invalidateQueries({ queryKey: ['groups', group.id, 'members'] })
    },
    onError: (err: Error) => setError(toUserFriendlyMessage(err)),
  })

  const removeMember = useMutation({
    mutationFn: async (memberUserId: string) => {
      await apiOrThrow<{ ok: boolean }>(`/api/groups/${group.id}/members/${memberUserId}`, {
        method: 'DELETE',
      })
    },
    onSuccess: () => {
      setSuccess(true)
      queryClient.invalidateQueries({ queryKey: ['groups'] })
      queryClient.invalidateQueries({ queryKey: ['groups', group.id, 'members'] })
    },
    onError: (err: Error) => setError(toUserFriendlyMessage(err)),
  })

  return (
    <div className="space-y-3">
      {success && (
        <Alert
          variant="success"
          description={t('success')}
          closable
          onClose={() => setSuccess(false)}
        />
      )}
      {error && (
        <AiAlert
          ctx={{ channel: 'list', errorCode: 'page.groups.error' }}
          variant="danger"
          description={error}
          closable
          onClose={() => setError('')}
        />
      )}

      <div className="flex items-center gap-1.5 text-label text-muted-foreground">
        <Shield className="h-3.5 w-3.5 shrink-0 text-primary/70" />
        <span className="truncate">
          {t('owner')}: {group.ownerId ?? '-'}
        </span>
        <span className="ml-auto shrink-0">
          {t('members')}: {group.memberCount}
        </span>
      </div>

      <div className="space-y-2">
        {membersQuery.isLoading ? (
          <div className="flex items-center gap-2 text-label text-muted-foreground">
            <Loading iconOnly size="md" className="h-3.5 w-3.5" />
            <span>{t('loadingMembers')}</span>
          </div>
        ) : membersQuery.isError ? (
          <div className="flex items-center gap-2 text-label text-danger">
            <span>{t('memberLoadFailed')}</span>
            <Button variant="outline" size="sm" onClick={() => void membersQuery.refetch()}>
              {t('retry')}
            </Button>
          </div>
        ) : members.length === 0 ? (
          <p className="text-label text-muted-foreground">{t('noMembers')}</p>
        ) : (
          <ul className="space-y-1.5">
            {members.map((member) => (
              <li
                key={member.id}
                className="flex items-center gap-2 rounded-md border border-line-divider px-2.5 py-1.5"
              >
                <div className="min-w-0 flex-1">
                  <p className="truncate text-label font-medium text-foreground">
                    {member.name || member.userId}
                  </p>
                  <p className="truncate text-caption text-muted-foreground">
                    {member.role}
                    {member.name ? ` · ${member.userId}` : ''}
                  </p>
                </div>
                {group.ownerId !== member.userId ? (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      void confirmDialog({
                        title: t('removeMember'),
                        content: t('confirmRemoveMember', { name: member.name || member.userId }),
                        variant: 'danger',
                      }).then((ok) => {
                        if (ok) removeMember.mutate(member.userId)
                      })
                    }}
                    disabled={removeMember.isPending}
                  >
                    {t('removeMember')}
                  </Button>
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="flex flex-col gap-2 sm:flex-row">
        <Input
          value={userId}
          onChange={(e) => setUserId(e.target.value)}
          placeholder={t('userId')}
          className="h-9"
          aria-label={t('userId')}
        />
        <Button
          size="sm"
          onClick={() => userId.trim() && addMember.mutate(userId.trim())}
          disabled={!userId.trim() || addMember.isPending}
          className="shrink-0"
        >
          {addMember.isPending ? (
            <Loading iconOnly size="md" className="mr-1.5 h-4 w-4" />
          ) : (
            <UserPlus className="mr-1.5 h-4 w-4" />
          )}
          {t('addMember')}
        </Button>
      </div>
    </div>
  )
}

// =============================================================================
// 编辑群组对话框
// =============================================================================

interface EditGroupDialogProps {
  group: Group | null
  open: boolean
  onOpenChange: (open: boolean) => void
  onSave: (payload: { name: string; description?: string }) => Promise<void>
}

function EditGroupDialog({ group, open, onOpenChange, onSave }: EditGroupDialogProps) {
  const t = useTranslations('eduAi.groups')
  const tc = useTranslations('common')

  const [name, setName] = React.useState('')
  const [description, setDescription] = React.useState('')
  const [saving, setSaving] = React.useState(false)
  const [error, setError] = React.useState('')

  React.useEffect(() => {
    if (open && group) {
      setName(group.name)
      setDescription(group.description ?? '')
      setError('')
    }
  }, [open, group])

  const handleSave = async () => {
    if (!name.trim()) {
      setError(t('groupNameRequired'))
      return
    }
    setSaving(true)
    setError('')
    try {
      await onSave({ name: name.trim(), description: description.trim() || undefined })
      onOpenChange(false)
    } catch (err) {
      setError(toFriendlyOr(err, '操作失败，请稍后重试'))
    } finally {
      setSaving(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>{t('edit')}</DialogTitle>
          <DialogDescription>{group?.name}</DialogDescription>
        </DialogHeader>
        <div className="space-y-4 py-2">
          {error && (
            <AiAlert
              ctx={{ channel: 'list', errorCode: 'page.groups.error' }}
              variant="danger"
              description={error}
              closable
              onClose={() => setError('')}
            />
          )}
          <div className="space-y-1.5">
            <Label htmlFor="group-name">{t('groupName')}</Label>
            <Input
              id="group-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={t('groupName')}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="group-desc">{t('description')}</Label>
            <Input
              id="group-desc"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder={t('description')}
            />
          </div>
        </div>
        <DialogFooter>
          <Button variant="tertiary" onClick={() => onOpenChange(false)} disabled={saving}>
            {tc('cancel')}
          </Button>
          <Button onClick={handleSave} disabled={saving}>
            {saving && <Loading iconOnly size="md" className="mr-1.5 h-4 w-4" />}
            {t('save')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

// =============================================================================
// 单个群组卡片
// =============================================================================

function GroupCard({
  group,
  onEdit,
  onDelete,
}: {
  group: Group
  onEdit: (group: Group) => void
  onDelete: (group: Group) => void
}) {
  const t = useTranslations('eduAi.groups')
  const locale = useLocale()

  const [membersOpen, setMembersOpen] = React.useState(false)
  const isCustomType = group.type === 'custom'

  return (
    <Card className="flex flex-col">
      <CardHeader className="gap-1.5 p-3 pb-2">
        <div className="flex items-start justify-between gap-2">
          <CardTitle className="line-clamp-1 text-base">{group.name}</CardTitle>
          <StatusPill
            className={cn(
              'shrink-0 rounded-md px-2 py-0.5 text-label',
              isCustomType ? 'bg-muted text-muted-foreground' : 'bg-primary/10 text-primary',
            )}
          >
            {isCustomType ? t('custom') : group.type}
          </StatusPill>
        </div>
        {group.description && (
          <CardDescription className="line-clamp-2 text-label">{group.description}</CardDescription>
        )}
      </CardHeader>

      <CardContent className="min-[640px]:p-3 flex flex-1 flex-col gap-2 p-3 pt-2">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-label text-muted-foreground">
          <span className="flex items-center gap-1.5">
            <Users className="h-3.5 w-3.5 shrink-0" />
            {t('members')}: {group.memberCount}
          </span>
          <span className="flex items-center gap-1.5">
            <UsersRound className="h-3.5 w-3.5 shrink-0" />
            {t('createdAt')}: {formatDate(group.createdAt, locale)}
          </span>
        </div>

        {membersOpen && (
          <div className="rounded-lg bg-muted/50 p-3">
            <MemberPanel group={group} />
          </div>
        )}

        <div className="mt-auto flex flex-wrap items-center gap-2 pt-2">
          <Button
            variant="outline"
            size="sm"
            className="flex-1"
            aria-expanded={membersOpen}
            onClick={() => setMembersOpen((o) => !o)}
          >
            {t('memberList')}
            <ChevronDown
              className={cn('ml-1 h-3.5 w-3.5 transition-transform', membersOpen && 'rotate-180')}
            />
          </Button>
          <Button variant="outline" size="sm" onClick={() => onEdit(group)}>
            <Pencil className="mr-1 h-3.5 w-3.5" />
            {t('edit')}
          </Button>
          <RowDeleteButton
            variant="outline"
            size="sm"
            onClick={() => onDelete(group)}
            tone="default"
            iconClassName="mr-1 h-3.5 w-3.5"
          >
            {t('delete')}
          </RowDeleteButton>
        </div>
      </CardContent>
    </Card>
  )
}

// =============================================================================
// 页面主体
// =============================================================================

export default function GroupsPage() {
  const t = useTranslations('eduAi.groups')
  const tc = useTranslations('common')
  // 2026-10-15 登录态门(与 settings/notifications 同型):未就绪/未登录不发注定 401 的请求,改显登录引导
  const tGate = useTranslations('chatHistory')
  const { allow } = useAuthGate()
  const queryClient = useQueryClient()

  const [name, setName] = React.useState('')
  const [description, setDescription] = React.useState('')
  const [feedback, setFeedback] = React.useState<FeedbackState | null>(null)
  const [editingGroup, setEditingGroup] = React.useState<Group | null>(null)
  const [editOpen, setEditOpen] = React.useState(false)

  const { data, isLoading, error } = useQuery({
    queryKey: ['groups'],
    queryFn: () => apiOrThrow<GroupListData>('/api/groups'),
    enabled: allow,
  })

  const createGroup = useMutation({
    mutationFn: async (payload: { name: string; description?: string }) => {
      const res = await apiOrThrow<{ group: Group }>('/api/groups', jsonOptions('POST', payload))
      return res.group
    },
    onSuccess: () => {
      setName('')
      setDescription('')
      setFeedback({ type: 'success', message: t('success') })
      queryClient.invalidateQueries({ queryKey: ['groups'] })
    },
    onError: (err: Error) => setFeedback({ type: 'danger', message: toUserFriendlyMessage(err) }),
  })

  const updateGroup = useMutation({
    mutationFn: async (payload: { id: string; name: string; description?: string }) => {
      const { id, ...rest } = payload
      await apiOrThrow<{ group: Group }>(`/api/groups/${id}`, jsonOptions('PATCH', rest))
    },
    onSuccess: () => {
      setFeedback({ type: 'success', message: t('success') })
      queryClient.invalidateQueries({ queryKey: ['groups'] })
    },
    onError: (err: Error) => setFeedback({ type: 'danger', message: toUserFriendlyMessage(err) }),
  })

  const deleteGroup = useMutation({
    mutationFn: async (id: string) => {
      await apiOrThrow<{ ok: boolean }>(`/api/groups/${id}`, { method: 'DELETE' })
    },
    onSuccess: () => {
      setFeedback({ type: 'success', message: t('success') })
      queryClient.invalidateQueries({ queryKey: ['groups'] })
    },
    onError: (err: Error) => setFeedback({ type: 'danger', message: toUserFriendlyMessage(err) }),
  })

  const handleDelete = (group: Group) => {
    void confirmDialog({ title: t('confirmDelete') }).then((ok) => {
      if (ok) deleteGroup.mutate(group.id)
    })
  }

  const handleEditSave = async (payload: { name: string; description?: string }) => {
    if (!editingGroup) return
    await updateGroup.mutateAsync({ id: editingGroup.id, ...payload })
  }

  const groups = data?.list ?? []

  return (
    <PageShell backFallbackHref="/">
      <header className="space-y-1">
        <h1 className="flex items-center gap-2 page-title">
          <UsersRound className="h-7 w-7 text-primary" />
          {t('title')}
        </h1>
        <p className="text-label text-muted-foreground">{t('subtitle')}</p>
      </header>

      {feedback && (
        <Alert
          variant={feedback.type}
          description={feedback.message}
          closable
          onClose={() => setFeedback(null)}
        />
      )}

      {/* 创建区 */}
      <Card>
        <CardHeader className="p-3 pb-0">
          <CardTitle className="flex items-center gap-2 text-body">
            <Plus className="h-4 w-4 text-primary" />
            {t('createGroup')}
          </CardTitle>
        </CardHeader>
        <CardContent className="min-[640px]:p-3 flex flex-col gap-2 p-3 sm:flex-row">
          <Input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder={t('groupName')}
            className="sm:max-w-xs"
            aria-label={t('groupName')}
          />
          <Input
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder={t('description')}
            className="flex-1"
            aria-label={t('description')}
          />
          <Button
            onClick={() =>
              createGroup.mutate({
                name: name.trim(),
                description: description.trim() || undefined,
              })
            }
            disabled={!name.trim() || createGroup.isPending}
            className="shrink-0"
          >
            {createGroup.isPending ? (
              <Loading iconOnly size="md" className="mr-1.5 h-4 w-4" />
            ) : (
              <Plus className="mr-1.5 h-4 w-4" />
            )}
            {t('createGroup')}
          </Button>
        </CardContent>
      </Card>

      {/* 群组列表 */}
      {!allow ? (
        <AuthGatePrompt message={tGate('loginRequired')} />
      ) : isLoading ? (
        <div className="empty-state-center">
          <Loading iconOnly size="md" className="h-5 w-5" />
        </div>
      ) : error ? (
        <AiAlert
          ctx={{ channel: 'list', errorCode: 'page.groups.error' }}
          variant="danger"
          description={toUserFriendlyMessage(error)}
        />
      ) : groups.length === 0 ? (
        <Empty icon={UsersRound} title={tc('empty')} />
      ) : (
        <div className="grid grid-cols-1 gap-4 min-[640px]:grid-cols-2 min-[1024px]:grid-cols-3">
          {groups.map((group) => (
            <GroupCard
              key={group.id}
              group={group}
              onEdit={(g) => {
                setEditingGroup(g)
                setEditOpen(true)
              }}
              onDelete={handleDelete}
            />
          ))}
        </div>
      )}

      <EditGroupDialog
        group={editingGroup}
        open={editOpen}
        onOpenChange={setEditOpen}
        onSave={handleEditSave}
      />
    </PageShell>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
