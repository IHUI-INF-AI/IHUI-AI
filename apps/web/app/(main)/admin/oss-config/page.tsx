// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'
import { useTranslations } from 'next-intl'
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
import { useDebounce } from '@/hooks/use-debounce'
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
const LABEL_KEY: Record<OssConfigStatus, 'statusActive' | 'statusShared' | 'statusRecycled'> = {
  active: 'statusActive',
  shared: 'statusShared',
  recycled: 'statusRecycled',
}
const RES = '/api/admin/oss/config'

export default function AdminOssConfigPage() {
  const t = useTranslations('admin.oss.configPage')
  const qc = useQueryClient()
  const { confirm, ConfirmDialogRenderer } = useConfirm()
  const [editing, setEditing] = React.useState<OssConfig | null>(null)
  const [form, setForm] = React.useState<OssConfigForm>(EMPTY)
  const [open, setOpen] = React.useState(false)
  const [search, setSearch] = React.useState('')
  const [page, setPage] = React.useState(1)
  const debouncedSearch = useDebounce(search.trim(), 300)

  const query = React.useMemo(() => {
    const q = new URLSearchParams({ page: String(page), pageSize: String(PAGE_SIZE) })
    if (debouncedSearch) q.set('search', debouncedSearch)
    return q.toString()
  }, [page, debouncedSearch])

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
      title: t('colName'),
      render: (c) => <span className="font-medium">{c.name}</span>,
    },
    {
      key: 'provider',
      title: t('colProvider'),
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
      title: t('colRegion'),
      render: (c) => <span className="text-muted-foreground">{c.region || '—'}</span>,
    },
    {
      key: 'status',
      title: t('colStatus'),
      render: (c) => (
        <span className={`rounded px-2 py-0.5 text-label ${BADGE[c.status]}`}>
          {t(LABEL_KEY[c.status])}
        </span>
      ),
    },
    {
      key: 'isDefault',
      title: t('colDefault'),
      render: (c) =>
        c.isDefault ? (
          <Check className="h-4 w-4 text-emerald-600" />
        ) : (
          <X className="h-4 w-4 text-muted-foreground" />
        ),
    },
    {
      key: 'actions',
      title: t('colActions'),
      align: 'right',
      render: (c) => (
        <div className="flex justify-end gap-1">
          <Button
            aria-label={t('editAria')}
            size="icon-sm"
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
            aria-label={t('deleteAria')}
            disabled={delMut.isPending}
            onClick={() => {
              void confirm({
                title: t('deleteConfirm'),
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
      toast.success(editing ? t('updated') : t('created'))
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
      toast.success(t('deleted'))
    },
    onError: (e: Error) => toast.error(toUserFriendlyMessage(e)),
  })

  return (
    <AdminPageContainer>
      <div className="flex items-start justify-between">
        <AdminPageTitle className="flex items-center gap-2">
          <Cloud className="h-6 w-6 text-primary" />
          {t('pageTitle')}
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
          {t('create')}
        </Button>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-body text-muted-foreground">{t('total', { total })}</p>
        <SearchInput
          value={search}
          onChange={(e) => {
            setSearch(e.target.value)
            setPage(1)
          }}
          placeholder={t('searchPlaceholder')}
          wrapperClassName="w-full max-w-xs"
        />
      </div>
      <DataTable<OssConfig>
        columns={columns}
        data={list}
        rowKey={(c) => c.id}
        loading={isLoading}
        emptyState={t('empty')}
        pagination={{ page, pageSize: PAGE_SIZE, total }}
        onPageChange={setPage}
      />
      {open && (
        <Card>
          <CardContent className="space-y-3 py-4">
            <h3 className="text-base font-semibold">
              {editing ? t('editTitle') : t('createTitle')}
            </h3>
            <div className="grid grid-cols-1 gap-3 min-[640px]:grid-cols-2">
              <div className="space-y-1">
                <label htmlFor="oss-config-name" className="text-label text-muted-foreground">
                  {t('name')}
                </label>
                <Input
                  id="oss-config-name"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                />
              </div>
              <div className="space-y-1">
                <label htmlFor="oss-config-provider" className="text-label text-muted-foreground">
                  {t('provider')}
                </label>
                <NativeSelect
                  id="oss-config-provider"
                  value={form.provider}
                  onChange={(e) => setForm({ ...form, provider: e.target.value })}
                  className="h-9 w-full rounded-md border border-line-container bg-transparent px-3 text-body"
                >
                  <option value="aliyun">{t('providerAliyun')}</option>
                  <option value="tencent">{t('providerTencent')}</option>
                  <option value="qiniu">{t('providerQiniu')}</option>
                  <option value="s3">AWS S3</option>
                  <option value="minio">MinIO</option>
                  <option value="local">{t('providerLocal')}</option>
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
                  SecretKey{editing ? t('secretKeep') : ''}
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
                  {t('description')}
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
                {t('defaultCheckbox')}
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
                {t('cancel')}
              </Button>
              <Button
                size="sm"
                disabled={!form.name.trim() || saveMut.isPending}
                onClick={() => saveMut.mutate()}
              >
                {t('save')}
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
