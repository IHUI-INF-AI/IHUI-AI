// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toUserFriendlyMessage } from '@ihui/shared/utils'
import { makeOpenFormHandler, openEditFormDialog } from '@/lib/form-dialog'
import { unwrapApiResult } from '@/lib/api-result'
import * as React from 'react'
import Link from 'next/link'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from '@/components/common/Toaster'
import { Pencil, Plus } from 'lucide-react'

import { fetchApi, fetchApiOrFallback as safeFetch } from '@/lib/api'
import { Button, Input, Label } from '@ihui/ui-react'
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
      toast.success('保存成功')
      setOpen(false)
      qc.invalidateQueries({ queryKey: ['admin', 'distribution', 'rules'] })
    },
    onError: (e: Error) => toast.error(toUserFriendlyMessage(e) || '保存失败'),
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
      title: '规则名称',
      render: (it) => <>{it.name}</>,
    },
    {
      key: 'c2',
      title: '等级',
      render: (it) => <>{it.level ?? '-'}</>,
    },
    {
      key: 'c3',
      title: '佣金比例',
      align: 'right',
      render: (it) => <>{fmtRate(it.rate)}</>,
    },
    {
      key: 'c4',
      title: '说明',
      render: (it) => <>{it.description ?? '-'}</>,
    },
    {
      key: 'c5',
      title: '状态',
      render: (it) => (
        <>
          <span
            className={cn(
              'inline-flex items-center rounded-md px-2 py-0.5 text-label font-medium',
              it.status === 'disabled'
                ? 'bg-muted text-muted-foreground'
                : 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-500',
            )}
          >
            {it.status === 'disabled' ? '已停用' : '启用中'}
          </span>
        </>
      ),
    },
    {
      key: 'c6',
      title: '操作',
      align: 'right',
      render: (it) => (
        <>
          <Button aria-label="编辑规则" variant="ghost" size="sm" onClick={() => openEdit(it)}>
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
        返回分销中心
      </Link>

      <div className="flex items-center justify-between">
        <AdminPageHeading title="佣金规则" subtitle="配置分级佣金比例" />
        <Button onClick={openCreate}>
          <Plus className="h-4 w-4" />
          新增规则
        </Button>
      </div>

      {listQ.isError && (
        <AiAlert
          ctx={{ channel: 'list', errorCode: 'page.distribution.rules.error' }}
          variant="danger"
          title="加载失败"
          description="无法获取佣金规则列表"
        />
      )}

      <div className="overflow-hidden rounded-lg border border-line-container">
        <DataTable<(typeof items)[number]>
          columns={columns}
          data={items}
          rowKey={(it, index) => String(it.id ?? index)}
          loading={listQ.isLoading}
          emptyState={<>暂无规则,点击"新增规则"创建</>}
          rowClassName="hover:bg-muted/30"
        />
      </div>

      <Drawer
        open={open}
        onClose={() => setOpen(false)}
        title={editing ? '编辑规则' : '新增规则'}
        width="28rem"
      >
        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label>规则名称</Label>
            <Input
              value={form.name}
              onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
              placeholder="如:一级分销"
            />
          </div>
          <div className="space-y-1.5">
            <Label>佣金比例(%)</Label>
            <Input
              type="number"
              value={form.rate / 100}
              onChange={(e) => setForm((f) => ({ ...f, rate: Number(e.target.value) * 100 }))}
              placeholder="如:10"
            />
            <p className="text-label text-muted-foreground">输入百分比数值,如 10 表示 10%</p>
          </div>
          <div className="space-y-1.5">
            <Label>说明</Label>
            <Input
              value={form.description}
              onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
              placeholder="可选"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="tertiary" onClick={() => setOpen(false)}>
              取消
            </Button>
            <Button
              onClick={() => saveMut.mutate()}
              disabled={saveMut.isPending || !form.name.trim()}
            >
              {saveMut.isPending ? '保存中...' : '保存'}
            </Button>
          </div>
        </div>
      </Drawer>
    </AdminPageContainer>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
