// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'
import { toUserFriendlyMessage } from '@ihui/shared/utils'
import { openFormDialog } from '@/lib/form-dialog'
import { unwrapApiResult } from '@/lib/api-result'
import * as React from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { Cloud, Plus, Edit, Check, X } from 'lucide-react'
import { toast } from '@/components/common/Toaster'
import { fetchApi } from '@/lib/api'
import { Button, Input, Card, CardContent, NativeSelect } from '@ihui/ui-react'
import { SearchInput } from '@ihui/ui-react/search-input'
import type { OssConfig, OssConfigForm, OssConfigListData, OssConfigStatus } from './types'
import { AdminPageContainer, AdminPageTitle } from '@/components/common'
import { DataTable, type Column } from '@/components/data/DataTable'
import { PasswordInput } from '@/components/ui/password-input'
import { useConfirm } from '@/hooks/use-confirm'
import { RowDeleteButton } from '@/components/common/row-delete-button'

const PAGE_SIZE = 20

const EMPTY: OssConfigForm = {
  name: '',
  provider: 'aliyun',
  endpoint: '',
  bucket: '',
  region: '',
  accessKey: '',
  secretKey: '',
  isDefault: false,
  description: '',
}
const BADGE: Record<OssConfigStatus, string> = {
  active: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400',
  shared: 'bg-blue-500/10 text-blue-600 dark:text-blue-400',
  recycled: 'bg-muted text-muted-foreground',
}
const LABEL: Record<OssConfigStatus, string> = { active: '激活', shared: '共享', recycled: '回收' }
const RES = '/api/admin/oss/config'

export default function AdminOssConfigPage() {
  const qc = useQueryClient()
  const { confirm, ConfirmDialogRenderer } = useConfirm()
  const [editing, setEditing] = React.useState<OssConfig | null>(null)
  const [form, setForm] = React.useState<OssConfigForm>(EMPTY)
  const [open, setOpen] = React.useState(false)
  const [search, setSearch] = React.useState('')
  const [page, setPage] = React.useState(1)

  const query = React.useMemo(() => {
    const q = new URLSearchParams({ page: String(page), pageSize: String(PAGE_SIZE) })
    if (search.trim()) q.set('search', search.trim())
    return q.toString()
  }, [page, search])

  const { data, isLoading } = useQuery({
    queryKey: ['admin', 'oss-config', query],
    queryFn: async () => {
      const r = await fetchApi<OssConfigListData>(`${RES}?${query}`)
      return unwrapApiResult(r)
    },
  })
  const list = data?.list ?? []
  const total = data?.total ?? 0

  const columns: Column<OssConfig>[] = [
    {
      key: 'name',
      title: '名称',
      render: (c) => <span className="font-medium">{c.name}</span>,
    },
    {
      key: 'provider',
      title: '提供商',
      render: (c) => <span className="text-muted-foreground">{c.provider}</span>,
    },
    {
      key: 'bucket',
      title: 'Bucket',
      render: (c) => (
        <span className="font-mono text-label text-muted-foreground">{c.bucket || '—'}</span>
      ),
    },
    {
      key: 'region',
      title: '区域',
      render: (c) => <span className="text-muted-foreground">{c.region || '—'}</span>,
    },
    {
      key: 'status',
      title: '状态',
      render: (c) => (
        <span className={`rounded px-2 py-0.5 text-label ${BADGE[c.status]}`}>
          {LABEL[c.status]}
        </span>
      ),
    },
    {
      key: 'isDefault',
      title: '默认',
      render: (c) =>
        c.isDefault ? (
          <Check className="h-4 w-4 text-emerald-600" />
        ) : (
          <X className="h-4 w-4 text-muted-foreground" />
        ),
    },
    {
      key: 'actions',
      title: '操作',
      align: 'right',
      render: (c) => (
        <div className="flex justify-end gap-1">
          <Button
            aria-label="编辑存储配置"
            size="sm"
            variant="ghost"
            onClick={() => {
              setEditing(c)
              setForm({
                name: c.name,
                provider: c.provider,
                endpoint: c.endpoint,
                bucket: c.bucket,
                region: c.region,
                accessKey: c.accessKey,
                secretKey: '',
                isDefault: c.isDefault,
                description: c.description,
              })
              setOpen(true)
            }}
          >
            <Edit className="h-4 w-4" />
          </Button>
          <RowDeleteButton
            aria-label="删除存储配置"
            disabled={delMut.isPending}
            onClick={() => {
              void confirm({
                title: '确定删除该配置?',
                variant: 'destructive',
              }).then((ok) => {
                if (ok) delMut.mutate(c.id)
              })
            }}
          />
        </div>
      ),
    },
  ]

  const saveMut = useMutation({
    mutationFn: () => {
      const body = JSON.stringify(form)
      return editing
        ? fetchApi(`${RES}/${editing.id}`, { method: 'PUT', body })
        : fetchApi(RES, { method: 'POST', body })
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin', 'oss-config'] })
      toast.success(editing ? '已更新' : '已创建')
      setOpen(false)
      setEditing(null)
      setForm(EMPTY)
    },
    onError: (e: Error) => toast.error(toUserFriendlyMessage(e)),
  })
  const delMut = useMutation({
    mutationFn: (id: string) => fetchApi(`${RES}/${id}`, { method: 'DELETE' }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin', 'oss-config'] })
      toast.success('已删除')
    },
    onError: (e: Error) => toast.error(toUserFriendlyMessage(e)),
  })

  return (
    <AdminPageContainer>
      <div className="flex items-start justify-between">
        <AdminPageTitle className="flex items-center gap-2">
          <Cloud className="h-6 w-6 text-primary" />
          OSS 配置
        </AdminPageTitle>
        <Button
          size="sm"
          onClick={() => {
            openFormDialog({
              setEditing,
              setForm,
              form: EMPTY,
              setOpen,
            })
          }}
        >
          <Plus className="h-4 w-4" />
          新建配置
        </Button>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-body text-muted-foreground">共 {total} 个配置</p>
        <SearchInput
          value={search}
          onChange={(e) => {
            setSearch(e.target.value)
            setPage(1)
          }}
          placeholder="搜索名称或值"
          wrapperClassName="w-full max-w-xs"
        />
      </div>
      <DataTable<OssConfig>
        columns={columns}
        data={list}
        rowKey={(c) => c.id}
        loading={isLoading}
        emptyState="暂无配置"
        pagination={{ page, pageSize: PAGE_SIZE, total }}
        onPageChange={setPage}
      />
      {open && (
        <Card>
          <CardContent className="space-y-3 py-4">
            <h3 className="text-base font-semibold">{editing ? '编辑配置' : '新建配置'}</h3>
            <div className="grid grid-cols-1 gap-3 min-[640px]:grid-cols-2">
              <div className="space-y-1">
                <label htmlFor="oss-config-name" className="text-label text-muted-foreground">
                  名称
                </label>
                <Input
                  id="oss-config-name"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                />
              </div>
              <div className="space-y-1">
                <label htmlFor="oss-config-provider" className="text-label text-muted-foreground">
                  提供商
                </label>
                <NativeSelect
                  id="oss-config-provider"
                  value={form.provider}
                  onChange={(e) => setForm({ ...form, provider: e.target.value })}
                  className="h-9 w-full rounded-md border border-line-container bg-transparent px-3 text-body"
                >
                  <option value="aliyun">阿里云</option>
                  <option value="tencent">腾讯云</option>
                  <option value="qiniu">七牛</option>
                  <option value="s3">AWS S3</option>
                  <option value="minio">MinIO</option>
                  <option value="local">本地</option>
                </NativeSelect>
              </div>
              <div className="space-y-1 min-[640px]:col-span-2">
                <label htmlFor="oss-config-endpoint" className="text-label text-muted-foreground">
                  Endpoint
                </label>
                <Input
                  id="oss-config-endpoint"
                  value={form.endpoint}
                  onChange={(e) => setForm({ ...form, endpoint: e.target.value })}
                />
              </div>
              <div className="space-y-1">
                <label htmlFor="oss-config-bucket" className="text-label text-muted-foreground">
                  Bucket
                </label>
                <Input
                  id="oss-config-bucket"
                  value={form.bucket}
                  onChange={(e) => setForm({ ...form, bucket: e.target.value })}
                />
              </div>
              <div className="space-y-1">
                <label htmlFor="oss-config-region" className="text-label text-muted-foreground">
                  Region
                </label>
                <Input
                  id="oss-config-region"
                  value={form.region}
                  onChange={(e) => setForm({ ...form, region: e.target.value })}
                />
              </div>
              <div className="space-y-1">
                <label htmlFor="oss-config-access-key" className="text-label text-muted-foreground">
                  AccessKey
                </label>
                <Input
                  id="oss-config-access-key"
                  value={form.accessKey}
                  onChange={(e) => setForm({ ...form, accessKey: e.target.value })}
                />
              </div>
              <div className="space-y-1">
                <label htmlFor="oss-config-secret-key" className="text-label text-muted-foreground">
                  SecretKey{editing ? '(留空不修改)' : ''}
                </label>
                <PasswordInput
                  id="oss-config-secret-key"
                  value={form.secretKey}
                  onChange={(e) => setForm({ ...form, secretKey: e.target.value })}
                />
              </div>
              <div className="space-y-1 min-[640px]:col-span-2">
                <label
                  htmlFor="oss-config-description"
                  className="text-label text-muted-foreground"
                >
                  描述
                </label>
                <Input
                  id="oss-config-description"
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                />
              </div>
              <label className="col-span-2 flex items-center gap-2 text-body">
                <input
                  type="checkbox"
                  checked={form.isDefault}
                  onChange={(e) => setForm({ ...form, isDefault: e.target.checked })}
                />
                设为默认配置
              </label>
            </div>
            <div className="flex justify-end gap-2">
              <Button
                variant="tertiary"
                size="sm"
                onClick={() => {
                  setOpen(false)
                  setEditing(null)
                  setForm(EMPTY)
                }}
              >
                取消
              </Button>
              <Button
                size="sm"
                disabled={!form.name.trim() || saveMut.isPending}
                onClick={() => saveMut.mutate()}
              >
                保存
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      <ConfirmDialogRenderer />
    </AdminPageContainer>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
