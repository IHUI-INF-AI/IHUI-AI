// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { useTranslations } from 'next-intl'
import { toUserFriendlyMessage } from '@ihui/shared/utils'
import { makeOpenFormHandler, openEditFormDialog } from '@/lib/form-dialog'
import { unwrapApiResult } from '@/lib/api-result'
import * as React from 'react'
import Link from 'next/link'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from '@/components/common/Toaster'
import { Pencil, Plus } from 'lucide-react'

import { fetchApi, fetchApiOrFallback as safeFetch } from '@/lib/api'
import { Badge, Button, Input, Label } from '@ihui/ui-react'
import { DataTable, type Column } from '@/components/data/DataTable'
import { Drawer } from '@/components/feedback'
import { cn } from '@/lib/utils'
import { AiAlert } from '@/components/ai/ai-assist'
import { AdminPageContainer } from '@/components/common'
import { AdminPageHeading } from '@/components/admin/admin-page-heading'

interface Rule {
  id: string
  name: string
  level?: number
  rate: number
  minAmount?: number
  maxAmount?: number
  status?: string
  description?: string
  updatedAt?: string
}

interface ListData {
  items?: Rule[]
  list?: Rule[]
  total?: number
}

const fmtRate = (rate: number) => `${(rate / 100).toFixed(2)}%`

interface FormState {
  name: string
  rate: number
  description: string
}

const EMPTY_FORM: FormState = { name: '', rate: 0, description: '' }

export default function AdminDistributionRulesPage() {
  const t = useTranslations('distribution.adminRules')
  const qc = useQueryClient()
  const [editing, setEditing] = React.useState<Rule | null>(null)
  const [open, setOpen] = React.useState(false)
  const [form, setForm] = React.useState<FormState>(EMPTY_FORM)

  const listQ = useQuery({
    queryKey: ['admin', 'distribution', 'rules'],
    queryFn: () => safeFetch<ListData>('/distribution/rules', { items: [], total: 0 }),
  })

  const items = listQ.data?.items ?? listQ.data?.list ?? []

  const saveMut = useMutation({
    mutationFn: async () => {
      const url = editing ? `/distribution/rules/${editing.id}` : '/distribution/rules'
      const r = await fetchApi<Rule>(url, {
        method: editing ? 'PUT' : 'POST',
        body: JSON.stringify(form),
      })
      return unwrapApiResult(r)
    },
    onSuccess: () => {
      toast.success(t('saveSuccess'))
      setOpen(false)
      qc.invalidateQueries({ queryKey: ['admin', 'distribution', 'rules'] })
    },
    onError: (e: Error) => toast.error(toUserFriendlyMessage(e) || t('saveFailed')),
  })

  const openEdit = (r: Rule) => {
    openEditFormDialog({
      item: r,
      toForm: (r) => ({ name: r.name, rate: r.rate, description: r.description ?? '' }),
      setEditing,
      setForm,
      setOpen,
    })
  }

  const openCreate = makeOpenFormHandler({ setEditing, setForm, form: EMPTY_FORM, setOpen })

  const columns: Column<(typeof items)[number]>[] = [
    {
      key: 'c1',
      title: t('colName'),
      render: (it) => <>{it.name}</>,
    },
    {
      key: 'c2',
      title: t('colLevel'),
      render: (it) => <>{it.level ?? '-'}</>,
    },
    {
      key: 'c3',
      title: t('colRate'),
      align: 'right',
      render: (it) => <>{fmtRate(it.rate)}</>,
    },
    {
      key: 'c4',
      title: t('colDesc'),
      render: (it) => <>{it.description ?? '-'}</>,
    },
    {
      key: 'c5',
      title: t('colStatus'),
      render: (it) => (
        <>
          <Badge
            variant="outline"
            className={cn(
              'h-auto border-transparent hover:bg-transparent',
              cn(
                'inline-flex items-center rounded-md px-2 py-0.5 text-label font-medium',
                it.status === 'disabled'
                  ? 'bg-muted text-muted-foreground'
                  : 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-500',
              ),
            )}
          >
            {it.status === 'disabled' ? t('statusDisabled') : t('statusEnabled')}
          </Badge>
        </>
      ),
    },
    {
      key: 'c6',
      title: t('colActions'),
      align: 'right',
      render: (it) => (
        <>
          <Button
            aria-label={t('editAria')}
            variant="ghost"
            size="icon-sm"
            onClick={() => openEdit(it)}
          >
            <Pencil className="h-3.5 w-3.5" />
          </Button>
        </>
      ),
    },
  ]

  return (
    <AdminPageContainer>
      <Link
        href="/admin/distribution"
        className="inline-flex items-center gap-1.5 text-body text-muted-foreground transition-colors hover:text-foreground"
      >
        {t('back')}
      </Link>

      <div className="flex items-center justify-between">
        <AdminPageHeading title={t('pageTitle')} subtitle={t('pageSubtitle')} />
        <Button onClick={openCreate}>
          <Plus className="h-4 w-4" />
          {t('create')}
        </Button>
      </div>

      {listQ.isError && (
        <AiAlert
          ctx={{ channel: 'list', errorCode: 'page.distribution.rules.error' }}
          variant="danger"
          title={t('loadFailed')}
          description={t('loadFailedDesc')}
        />
      )}

      <div className="overflow-hidden rounded-lg border border-line-container">
        <DataTable<(typeof items)[number]>
          columns={columns}
          data={items}
          rowKey={(it, index) => String(it.id ?? index)}
          loading={listQ.isLoading}
          emptyState={<>{t('empty')}</>}
          rowClassName="hover:bg-muted/30"
        />
      </div>

      <Drawer
        open={open}
        onClose={() => setOpen(false)}
        title={editing ? t('editTitle') : t('createTitle')}
        width="28rem"
      >
        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label>{t('nameLabel')}</Label>
            <Input
              value={form.name}
              onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
              placeholder={t('namePlaceholder')}
            />
          </div>
          <div className="space-y-1.5">
            <Label>{t('rateLabel')}</Label>
            <Input
              type="number"
              value={form.rate / 100}
              onChange={(e) => setForm((f) => ({ ...f, rate: Number(e.target.value) * 100 }))}
              placeholder={t('ratePlaceholder')}
            />
            <p className="text-label text-muted-foreground">{t('rateHint')}</p>
          </div>
          <div className="space-y-1.5">
            <Label>{t('descLabel')}</Label>
            <Input
              value={form.description}
              onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
              placeholder={t('descPlaceholder')}
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="tertiary" onClick={() => setOpen(false)}>
              {t('cancel')}
            </Button>
            <Button
              onClick={() => saveMut.mutate()}
              disabled={saveMut.isPending || !form.name.trim()}
            >
              {saveMut.isPending ? t('saving') : t('save')}
            </Button>
          </div>
        </div>
      </Drawer>
    </AdminPageContainer>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
