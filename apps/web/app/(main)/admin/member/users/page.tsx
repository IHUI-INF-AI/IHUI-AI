// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { Users, Plus } from 'lucide-react'
import { toast } from 'sonner'

import { Button } from '@ihui/ui-react'

import { UserFilter } from './UserFilter'
import { UserTable } from './UserTable'
import { CreateUserDialog } from './CreateUserDialog'
import { DeleteUserDialog } from './DeleteUserDialog'
import { PAGE_SIZE } from './helpers'
import { apiOrThrow } from '@/lib/api'
import type { ListData, MemberUser, CreateUserForm } from './types'
import { BackButton, ListPager } from '@/components/common'

const EMPTY_FORM: CreateUserForm = {
  nickname: '',
  phone: '',
  email: '',
  password: '',
}

export default function AdminMemberUsersPage() {
  const qc = useQueryClient()
  const [search, setSearch] = React.useState('')
  const [debounced, setDebounced] = React.useState('')
  const [level, setLevel] = React.useState('all')
  const [status, setStatus] = React.useState('all')
  const [page, setPage] = React.useState(1)
  const [createOpen, setCreateOpen] = React.useState(false)
  const [createForm, setCreateForm] = React.useState<CreateUserForm>(EMPTY_FORM)
  const [deleteTarget, setDeleteTarget] = React.useState<MemberUser | null>(null)

  React.useEffect(() => {
    const tm = setTimeout(() => {
      setDebounced(search)
      setPage(1)
    }, 300)
    return () => clearTimeout(tm)
  }, [search])

  const { data, isLoading } = useQuery({
    queryKey: ['admin', 'member', 'users', debounced, level, status, page],
    queryFn: () => {
      const qs = new URLSearchParams({ page: String(page), pageSize: String(PAGE_SIZE) })
      if (debounced) qs.set('search', debounced)
      if (level !== 'all') qs.set('level', level)
      if (status !== 'all') qs.set('status', status)
      return apiOrThrow<ListData>(`/api/admin/member/users?${qs.toString()}`)
    },
  })

  const patchMut = useMutation({
    mutationFn: (p: { id: string; body: { status?: number; level?: number } }) =>
      apiOrThrow(`/api/admin/member/users/${p.id}`, {
        method: 'PATCH',
        body: JSON.stringify(p.body),
      }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['admin', 'member', 'users'] }),
  })

  const createMut = useMutation({
    mutationFn: (body: { nickname: string; phone?: string; email?: string; password: string }) =>
      apiOrThrow('/api/admin/member/users', { method: 'POST', body: JSON.stringify(body) }),
    onSuccess: () => {
      toast.success('用户创建成功')
      qc.invalidateQueries({ queryKey: ['admin', 'member', 'users'] })
      setCreateOpen(false)
      setCreateForm(EMPTY_FORM)
    },
    onError: (e: Error) => toast.error(e.message),
  })

  const deleteMut = useMutation({
    mutationFn: (id: string) => apiOrThrow(`/api/admin/member/users/${id}`, { method: 'DELETE' }),
    onSuccess: () => {
      toast.success('用户已删除')
      qc.invalidateQueries({ queryKey: ['admin', 'member', 'users'] })
      setDeleteTarget(null)
    },
    onError: (e: Error) => {
      toast.error(e.message)
      setDeleteTarget(null)
    },
  })

  // 远程终端按账号开通(2026-12-09):默认全关,管理员在这里逐个开;管理员本人恒可用
  const { data: remoteAccess } = useQuery({
    queryKey: ['remote', 'access', 'list'],
    queryFn: () => apiOrThrow<{ granted: Array<{ userId: string }> }>('/api/remote/access/list'),
  })

  const grantMut = useMutation({
    mutationFn: (p: { userId: string; enabled: boolean }) =>
      apiOrThrow('/api/remote/access/grant', { method: 'POST', body: JSON.stringify(p) }),
    onSuccess: () => {
      toast.success('远程终端权限已更新')
      qc.invalidateQueries({ queryKey: ['remote', 'access', 'list'] })
    },
    onError: (e: Error) => toast.error(e.message),
  })

  const grantedIds = React.useMemo(
    () => new Set((remoteAccess?.granted ?? []).map((g) => g.userId)),
    [remoteAccess],
  )

  const handleRemoteToggle = (u: MemberUser) => {
    grantMut.mutate({ userId: u.id, enabled: !grantedIds.has(u.id) })
  }

  const list = data?.list ?? []
  const total = data?.total ?? 0
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE))

  const handleLevelChange = (v: string) => {
    setLevel(v)
    setPage(1)
  }
  const handleStatusChange = (v: string) => {
    setStatus(v)
    setPage(1)
  }

  const handleStatusToggle = (u: MemberUser) => {
    const isActive = (u.status ?? 0) === 1
    patchMut.mutate({ id: u.id, body: { status: isActive ? 0 : 1 } })
  }

  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!createForm.nickname.trim()) return toast.error('请输入昵称')
    if (!createForm.phone.trim() && !createForm.email.trim())
      return toast.error('手机号和邮箱至少填一个')
    if (createForm.password.length < 6) return toast.error('密码至少 6 位')
    const body: { nickname: string; phone?: string; email?: string; password: string } = {
      nickname: createForm.nickname.trim(),
      password: createForm.password,
    }
    if (createForm.phone.trim()) body.phone = createForm.phone.trim()
    if (createForm.email.trim()) body.email = createForm.email.trim()
    createMut.mutate(body)
  }

  return (
    <div className="space-y-4 px-4 py-4">
      <BackButton />
      <div className="flex items-start justify-between">
        <div>
          <h1 className="flex items-center gap-2 text-display font-bold tracking-tight">
            <Users className="h-6 w-6 text-primary" />
            会员用户列表
          </h1>
          <p className="mt-1 text-body text-muted-foreground">管理平台会员用户</p>
        </div>
        <Button size="sm" onClick={() => setCreateOpen(true)}>
          <Plus className="h-4 w-4" />
          新增用户
        </Button>
      </div>

      <UserFilter
        search={search}
        onSearchChange={setSearch}
        level={level}
        onLevelChange={handleLevelChange}
        status={status}
        onStatusChange={handleStatusChange}
      />

      <UserTable
        list={list}
        isLoading={isLoading}
        patchPending={patchMut.isPending}
        deletePending={deleteMut.isPending}
        onStatusToggle={handleStatusToggle}
        onDelete={setDeleteTarget}
        grantedIds={grantedIds}
        remotePending={grantMut.isPending}
        onRemoteToggle={handleRemoteToggle}
      />

      <ListPager
        summary={`共 ${total} 条`}
        page={page}
        totalPages={totalPages}
        pageLabel={`${page} / ${totalPages}`}
        prevLabel={'上一页'}
        nextLabel={'下一页'}
        onPrev={() => setPage((p) => Math.max(1, p - 1))}
        onNext={() => setPage((p) => p + 1)}
      />

      <CreateUserDialog
        open={createOpen}
        onOpenChange={setCreateOpen}
        form={createForm}
        onChange={setCreateForm}
        submitting={createMut.isPending}
        onSubmit={handleCreateSubmit}
      />

      <DeleteUserDialog
        target={deleteTarget}
        onOpenChange={(o) => !o && setDeleteTarget(null)}
        submitting={deleteMut.isPending}
        onConfirm={() => deleteTarget && deleteMut.mutate(deleteTarget.id)}
      />
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
