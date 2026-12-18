// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { useParams, useRouter } from 'next/navigation'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'

import { confirmDialog } from '@/components/feedback'
import { AuthGatePrompt } from '@/components/common'
import { useAuthGate } from '@/hooks/use-auth-gate'
import { useTheme } from '@/hooks/use-theme'
import {
  TeamWorkspaceScreen,
  type TeamWorkspaceSettingsForm,
  type TeamWorkspaceMember,
  type TeamWorkspaceInvitation,
  type TeamWorkspaceTab,
} from '@ihui/rn-app/features/teams/TeamWorkspaceScreen'

import { api, fmt } from './helpers'
import type { Role, TeamDetail, TeamMember, Invitation } from './types'

// 2026-12-08 收编:详情页(信息卡 + 成员/邀请/设置三 tab)改由共享屏 TeamWorkspaceScreen 承载。
// 取数、mutation、确认弹窗、日期格式化仍留在端内;屏内不碰平台 API。
export default function TeamDetailPage() {
  const { id } = useParams<{ id: string }>()
  const router = useRouter()
  const t = useTranslations()
  const tGate = useTranslations('chatHistory')
  const { allow } = useAuthGate()
  const qc = useQueryClient()
  const { resolvedTheme } = useTheme()

  const teamQ = useQuery({
    queryKey: ['teams', id],
    queryFn: () => api<{ team: TeamDetail }>(`/api/teams/${id}`).then((d) => d.team),
    enabled: allow,
  })
  const membersQ = useQuery({
    queryKey: ['teams', id, 'members'],
    queryFn: () => api<{ members: TeamMember[] }>(`/api/teams/${id}/members`).then((d) => d.members),
    enabled: allow,
  })
  const invitesQ = useQuery({
    queryKey: ['teams', id, 'invitations'],
    queryFn: () =>
      api<{ invitations: Invitation[] }>(`/api/teams/${id}/invitations`).then((d) => d.invitations),
    enabled: allow,
  })

  const [tab, setTab] = React.useState<TeamWorkspaceTab>('members')
  const [invitee, setInvitee] = React.useState('')
  const [inviteErr, setInviteErr] = React.useState<string | null>(null)
  const [settingsForm, setSettingsForm] = React.useState<TeamWorkspaceSettingsForm>({
    name: '',
    description: '',
  })
  const [settingsErr, setSettingsErr] = React.useState<string | null>(null)
  const [inited, setInited] = React.useState(false)

  const team = teamQ.data
  React.useEffect(() => {
    if (team && !inited) {
      setSettingsForm({ name: team.name, description: team.description })
      setInited(true)
    }
  }, [team, inited])

  const inviteMut = useMutation({
    mutationFn: (v: string) =>
      api(`/api/teams/${id}/invitations`, { method: 'POST', body: JSON.stringify({ email: v }) }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['teams', id, 'invitations'] })
      setInvitee('')
      setInviteErr(null)
    },
    onError: (e: Error) => setInviteErr(e.message),
  })
  const removeMut = useMutation({
    mutationFn: (memberId: string) => api(`/api/teams/${id}/members/${memberId}`, { method: 'DELETE' }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['teams', id, 'members'] }),
  })
  const roleMut = useMutation({
    mutationFn: (p: { memberId: string; role: Role }) =>
      api(`/api/teams/${id}/members/${p.memberId}`, {
        method: 'PATCH',
        body: JSON.stringify({ role: p.role }),
      }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['teams', id, 'members'] }),
  })
  const cancelInvMut = useMutation({
    mutationFn: (invId: string) => api(`/api/teams/${id}/invitations/${invId}`, { method: 'DELETE' }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['teams', id, 'invitations'] }),
  })
  const updateMut = useMutation({
    mutationFn: () =>
      api(`/api/teams/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ name: settingsForm.name, description: settingsForm.description }),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['teams', id] })
      qc.invalidateQueries({ queryKey: ['teams'] })
      setSettingsErr(null)
    },
    onError: (e: Error) => setSettingsErr(e.message),
  })
  const deleteMut = useMutation({
    mutationFn: () => api(`/api/teams/${id}`, { method: 'DELETE' }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['teams'] })
      router.push('/teams')
    },
  })

  // 屏的成员回调按 userId 传出,团队 API 按 member 记录 id 操作,这里做一次映射
  const memberIdOf = (userId: string) =>
    membersQ.data?.find((m) => m.userId === userId)?.id ?? userId

  const members: TeamWorkspaceMember[] = (membersQ.data ?? []).map((m) => ({
    id: m.id,
    userId: m.userId,
    nickname: m.nickname,
    role: m.role,
    joinedAt: fmt(m.joinedAt),
  }))
  const invitations: TeamWorkspaceInvitation[] = (invitesQ.data ?? []).map((i) => ({
    id: i.id,
    invitee: i.invitee,
    status: i.status,
    expiresAt: fmt(i.expiresAt),
  }))

  if (!allow) {
    return (
      <div className="mx-auto w-full max-w-5xl px-4 py-4">
        <AuthGatePrompt message={tGate('loginRequired')} />
      </div>
    )
  }

  return (
    <TeamWorkspaceScreen
      t={t}
      colorScheme={resolvedTheme === 'dark' ? 'dark' : 'light'}
      onBack={() => router.push('/teams')}
      loading={teamQ.isLoading}
      error={teamQ.error ? (teamQ.error as Error).message : null}
      team={team ? { ...team, createdAt: fmt(team.createdAt) } : null}
      onRefresh={() => {
        void teamQ.refetch()
        void membersQ.refetch()
        void invitesQ.refetch()
      }}
      activeTab={tab}
      onSelectTab={setTab}
      membersLoading={membersQ.isLoading}
      members={members}
      onRoleChange={(userId, next) => roleMut.mutate({ memberId: memberIdOf(userId), role: next })}
      onRemoveMember={(userId) => {
        void confirmDialog({ title: t('teamsPage.removeMember') }).then((ok) => {
          if (ok) removeMut.mutate(memberIdOf(userId))
        })
      }}
      invitationsLoading={invitesQ.isLoading}
      invitations={invitations}
      invitee={invitee}
      onInviteeChange={(v) => {
        setInvitee(v)
        setInviteErr(null)
      }}
      onSendInvite={() => {
        setInviteErr(null)
        if (!invitee.trim()) {
          setInviteErr(t('teamsPage.inviteeRequired'))
          return
        }
        inviteMut.mutate(invitee.trim())
      }}
      inviting={inviteMut.isPending}
      inviteError={inviteErr}
      onCancelInvitation={(invId) => cancelInvMut.mutate(invId)}
      settingsForm={settingsForm}
      onSettingsChange={(patch) => {
        setSettingsForm((s) => ({ ...s, ...patch }))
        setSettingsErr(null)
      }}
      settingsError={settingsErr}
      saving={updateMut.isPending}
      onSaveSettings={() => {
        setSettingsErr(null)
        if (!settingsForm.name.trim()) {
          setSettingsErr(t('teamsPage.nameRequired'))
          return
        }
        updateMut.mutate()
      }}
      deleting={deleteMut.isPending}
      onDeleteTeam={() => {
        void confirmDialog({ title: t('teamsPage.deleteConfirm') }).then((ok) => {
          if (ok) deleteMut.mutate()
        })
      }}
    />
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
