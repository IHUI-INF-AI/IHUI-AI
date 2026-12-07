// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { useLocale, useTranslations } from 'next-intl'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  GroupsScreen,
  type GroupFormValues,
  type GroupView,
} from '@ihui/rn-app/pilot'
import { apiOrThrow } from '@/lib/api'
import { confirmDialog } from '@/components/feedback'
import { useAuthGate } from '@/hooks/use-auth-gate'
import { useAuthStore } from '@/stores/auth'
import { useTheme } from '@/hooks/use-theme'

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

function jsonOptions(method: string, body: unknown): RequestInit {
  return {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  }
}

function toView(g: Group): GroupView {
  return {
    id: g.id,
    name: g.name,
    type: g.type,
    description: g.description ?? null,
    ownerId: g.ownerId ?? null,
    memberCount: g.memberCount,
    createdAt: g.createdAt,
  }
}

/**
 * 群组：共享屏 GroupsScreen 的 Web 承载器。
 * 2026-12-07 收编：原 536 行 Web 版（列表 + 新建表单 + 编辑弹层 + 删除确认）改为共享屏，
 * 本文件只做 /api/groups 的四个 mutation、日期格式化与 confirmDialog 桥。
 */
export default function GroupsPage() {
  const t = useTranslations()
  const locale = useLocale()
  const { allow } = useAuthGate()
  const { resolvedTheme } = useTheme()
  const userId = useAuthStore((s) => s.user?.id ?? null)
  const qc = useQueryClient()

  const dateFmt = React.useMemo(
    () => new Intl.DateTimeFormat(locale, { year: 'numeric', month: '2-digit', day: '2-digit' }),
    [locale],
  )

  const listQ = useQuery({
    queryKey: ['groups'],
    queryFn: () => apiOrThrow<GroupListData>('/api/groups'),
    enabled: allow,
  })

  const invalidate = () => qc.invalidateQueries({ queryKey: ['groups'] })

  const createMut = useMutation({
    mutationFn: async (values: GroupFormValues) =>
      apiOrThrow<{ group: Group }>(
        '/api/groups',
        jsonOptions('POST', { name: values.name, description: values.description || undefined }),
      ),
    onSuccess: invalidate,
  })

  const updateMut = useMutation({
    mutationFn: async (payload: { id: string; values: GroupFormValues }) =>
      apiOrThrow<{ group: Group }>(
        `/api/groups/${payload.id}`,
        jsonOptions('PATCH', {
          name: payload.values.name,
          description: payload.values.description || undefined,
        }),
      ),
    onSuccess: invalidate,
  })

  const deleteMut = useMutation({
    mutationFn: async (id: string) =>
      apiOrThrow<{ ok: boolean }>(`/api/groups/${id}`, { method: 'DELETE' }),
    onSuccess: invalidate,
  })

  const addMemberMut = useMutation({
    mutationFn: async (payload: { id: string; userId: string }) =>
      apiOrThrow<{ member: unknown }>(
        `/api/groups/${payload.id}/members`,
        jsonOptions('POST', { userId: payload.userId }),
      ),
    onSuccess: invalidate,
  })

  return (
    <GroupsScreen
      t={t}
      groups={(listQ.data?.list ?? []).map(toView)}
      loading={!allow ? false : listQ.isLoading}
      error={listQ.error instanceof Error ? listQ.error.message : null}
      currentUserId={userId}
      formatDate={(iso) => {
        const d = new Date(iso)
        return Number.isNaN(d.getTime()) ? iso : dateFmt.format(d)
      }}
      onRefresh={() => void listQ.refetch()}
      onCreate={async (values) => {
        await createMut.mutateAsync(values)
      }}
      onUpdate={async (id, values) => {
        await updateMut.mutateAsync({ id, values })
      }}
      onDelete={async (id) => {
        await deleteMut.mutateAsync(id)
      }}
      onAddMember={async (id, memberId) => {
        await addMemberMut.mutateAsync({ id, userId: memberId })
      }}
      onConfirm={async (opts) => confirmDialog({ title: opts.title, content: opts.message })}
      colorScheme={resolvedTheme === 'dark' ? 'dark' : 'light'}
    />
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
