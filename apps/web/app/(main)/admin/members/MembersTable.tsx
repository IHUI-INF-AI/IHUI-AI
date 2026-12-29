// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toUserFriendlyMessage } from '@ihui/shared/utils'
import { confirmDeleteAction } from '@/components/feedback'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from '@/components/common/Toaster'
import { useTranslations } from 'next-intl'
import { Users, CheckCircle2, XCircle, Ban, Unlock, KeyRound } from 'lucide-react'
import { Badge, Button } from '@ihui/ui-react'
import { cn } from '@/lib/utils'
import { Tooltip } from '@/components/feedback'
import { DataTable, type Column } from '@/components/data'
import { type Member, type MemberAction, api, statusBadgeClass, statusDotClass } from './types'
import { RowDeleteButton } from '@/components/common/row-delete-button'

export function MembersTable({
  members,
  isLoading,
  error,
  levelMap,
  page,
  pageSize,
  total,
  onPageChange,
  onReset,
}: {
  members: Member[]
  isLoading: boolean
  error: unknown
  levelMap: Map<string, string>
  page: number
  pageSize: number
  total: number
  onPageChange: (page: number) => void
  onReset: (m: Member) => void
}) {
  const t = useTranslations('admin.members')
  const qc = useQueryClient()

  const actionMessages: Record<MemberAction, string> = {
    approved: t('approveSuccess'),
    reject: t('rejectSuccess'),
    seal: t('sealSuccess'),
    unseal: t('unsealSuccess'),
  }

  const actionMut = useMutation({
    mutationFn: ({ action, id }: { action: MemberAction; id: string }) =>
      api(`/api/admin/members/${action}`, {
        method: 'PUT',
        body: JSON.stringify({ id }),
      }),
    onSuccess: (_d, vars) => {
      toast.success(actionMessages[vars.action])
      qc.invalidateQueries({ queryKey: ['admin', 'members'] })
    },
    onError: (e: Error) => toast.error(toUserFriendlyMessage(e)),
  })

  const deleteMut = useMutation({
    mutationFn: (id: string) =>
      api(`/api/admin/members?id=${encodeURIComponent(id)}`, { method: 'DELETE' }),
    onSuccess: () => {
      toast.success(t('deleteSuccess'))
      qc.invalidateQueries({ queryKey: ['admin', 'members'] })
    },
    onError: (e: Error) => toast.error(toUserFriendlyMessage(e)),
  })

  function handleDelete(member: Member) {
    confirmDeleteAction(t('deleteConfirm'), () => deleteMut.mutate(member.id))
  }

  function statusLabel(status: number) {
    if (status === 1) return t('statusActive')
    if (status === 2) return t('statusSealed')
    return t('statusPending')
  }

  const columns: Column<Member>[] = [
    {
      key: 'username',
      title: t('colUsername'),
      render: (member) => (
        <div>
          <div className="font-medium">{member.username ?? '—'}</div>
          {member.mobile ? (
            <div className="text-label text-muted-foreground">{member.mobile}</div>
          ) : null}
        </div>
      ),
    },
    {
      key: 'nickname',
      title: t('colNickname'),
      render: (member) => member.nickname ?? '—',
    },
    {
      key: 'company',
      title: t('colCompany'),
      render: (member) =>
        member.companyId ? (
          <Badge
            variant="outline"
            className={cn(
              'h-auto border-transparent hover:bg-transparent',
              'inline-flex items-center rounded-md bg-sky-500/10 px-2 py-0.5 text-label font-medium text-sky-600 dark:text-sky-400',
            )}
          >
            {t('bound')}
          </Badge>
        ) : (
          <span className="text-muted-foreground">—</span>
        ),
    },
    {
      key: 'level',
      title: t('colLevel'),
      render: (member) =>
        member.levelId && levelMap.has(member.levelId) ? (
          <Badge
            variant="outline"
            className={cn(
              'h-auto border-transparent hover:bg-transparent',
              'inline-flex items-center rounded-md bg-violet-500/10 px-2 py-0.5 text-label font-medium text-violet-600 dark:text-violet-400',
            )}
          >
            {levelMap.get(member.levelId)}
          </Badge>
        ) : (
          <span className="text-muted-foreground">—</span>
        ),
    },
    {
      key: 'status',
      title: t('colStatus'),
      render: (member) => (
        <Badge
          variant="outline"
          className={cn(
            'h-auto border-transparent hover:bg-transparent',
            cn(
              'inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-label font-medium',
              statusBadgeClass(member.status),
            ),
          )}
        >
          <span className={cn('h-1.5 w-1.5 rounded-full', statusDotClass(member.status))} />
          {statusLabel(member.status)}
        </Badge>
      ),
    },
    {
      key: 'actions',
      title: t('colActions'),
      align: 'right',
      render: (member) => (
        <div className="flex flex-nowrap items-center justify-end gap-1">
          {member.status === 0 ? (
            <>
              <Tooltip content={t('approve')}>
                <span className="inline-flex">
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    className="shrink-0"
                    onClick={() => actionMut.mutate({ action: 'approved', id: member.id })}
                    disabled={actionMut.isPending}
                  >
                    <CheckCircle2 className="h-4 w-4 shrink-0" />
                  </Button>
                </span>
              </Tooltip>
              <Tooltip content={t('reject')}>
                <span className="inline-flex">
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    className="shrink-0"
                    onClick={() => actionMut.mutate({ action: 'reject', id: member.id })}
                    disabled={actionMut.isPending}
                  >
                    <XCircle className="h-4 w-4 shrink-0" />
                  </Button>
                </span>
              </Tooltip>
            </>
          ) : null}
          {member.status === 1 ? (
            <Tooltip content={t('seal')}>
              <span className="inline-flex">
                <Button
                  variant="ghost"
                  size="icon-sm"
                  className="shrink-0"
                  onClick={() => actionMut.mutate({ action: 'seal', id: member.id })}
                  disabled={actionMut.isPending}
                >
                  <Ban className="h-4 w-4 shrink-0" />
                </Button>
              </span>
            </Tooltip>
          ) : null}
          {member.status === 2 ? (
            <Tooltip content={t('unseal')}>
              <span className="inline-flex">
                <Button
                  variant="ghost"
                  size="icon-sm"
                  className="shrink-0"
                  onClick={() => actionMut.mutate({ action: 'unseal', id: member.id })}
                  disabled={actionMut.isPending}
                >
                  <Unlock className="h-4 w-4 shrink-0" />
                </Button>
              </span>
            </Tooltip>
          ) : null}
          <Tooltip content={t('resetPwd')}>
            <Button
              variant="ghost"
              size="icon-sm"
              className="shrink-0"
              onClick={() => onReset(member)}
            >
              <KeyRound className="h-4 w-4 shrink-0" />
            </Button>
          </Tooltip>
          <Tooltip content={t('delete')}>
            <span className="inline-flex">
              <RowDeleteButton
                onClick={() => handleDelete(member)}
                disabled={deleteMut.isPending}
                className="shrink-0"
                iconClassName="h-4 w-4 shrink-0"
              />
            </span>
          </Tooltip>
        </div>
      ),
    },
  ]

  return (
    <DataTable
      columns={columns}
      data={error ? [] : members}
      rowKey={(member) => member.id}
      loading={isLoading}
      emptyState={
        error ? (
          <span className="text-destructive">{toUserFriendlyMessage(error)}</span>
        ) : (
          <div>
            <Users className="empty-state-icon" />
            {t('noData')}
          </div>
        )
      }
      pagination={{ page, pageSize, total }}
      onPageChange={onPageChange}
    />
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
