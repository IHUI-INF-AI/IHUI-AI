// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toUserFriendlyMessage } from '@ihui/shared/utils'
import * as React from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { useTranslations } from 'next-intl'
import { toast } from '@/components/common/Toaster'
import { Plus } from 'lucide-react'

import { HasPermi } from '@/components/auth/HasPermi'
import { Button, Input } from '@ihui/ui-react'

import { api, PERM, RESOURCE } from './helpers'
import { inputCls } from './ui'
import { Section } from './section'
import type { HrDepartment, HrEmployee, ListData } from './types'
import { DataTable, type Column } from '@/components/data/DataTable'

export function DepartmentsTab({ t }: { t: ReturnType<typeof useTranslations> }) {
  const qc = useQueryClient()
  const { data, isLoading } = useQuery({
    queryKey: ['hr', 'departments'],
    queryFn: () => api<ListData<HrDepartment>>(`${RESOURCE}/departments`),
  })
  const [name, setName] = React.useState('')
  const createMut = useMutation({
    mutationFn: () =>
      api(`${RESOURCE}/departments`, { method: 'POST', body: JSON.stringify({ name }) }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['hr', 'departments'] })
      toast.success(t('createSuccess'))
      setName('')
    },
    onError: (e: Error) => toast.error(toUserFriendlyMessage(e)),
  })
  const list = data?.list ?? []
  const columns: Column<HrDepartment>[] = [
    { key: 'name', title: t('colName'), render: (d) => d.name },
    { key: 'id', title: t('colId'), render: (d) => d.id },
  ]
  return (
    <Section title={t('tabDepartments')}>
      <div className="flex items-end gap-2">
        <label className="font-[weight:inherit] text-body">
          {t('colName')}
          <Input
            className={`${inputCls} h-auto w-auto`}
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
        </label>
        <HasPermi code={`${PERM}:manage`}>
          <Button
            size="sm"
            disabled={!name || createMut.isPending}
            onClick={() => createMut.mutate()}
          >
            <Plus className="h-4 w-4" />
            {t('add')}
          </Button>
        </HasPermi>
      </div>
      <DataTable<HrDepartment>
        className="font-[weight:inherit] text-body"
        columns={columns}
        data={list}
        rowKey={(d) => d.id}
        loading={isLoading}
        emptyState={t('noData')}
        rowClassName="even:bg-muted-soft"
      />
    </Section>
  )
}

export function EmployeesTab({ t }: { t: ReturnType<typeof useTranslations> }) {
  const qc = useQueryClient()
  const { data, isLoading } = useQuery({
    queryKey: ['hr', 'employees'],
    queryFn: () => api<ListData<HrEmployee>>(`${RESOURCE}/employees`),
  })
  const [form, setForm] = React.useState({
    employeeNo: '',
    name: '',
    departmentId: '',
    position: '',
  })
  const createMut = useMutation({
    mutationFn: () => api(`${RESOURCE}/employees`, { method: 'POST', body: JSON.stringify(form) }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['hr', 'employees'] })
      toast.success(t('createSuccess'))
      setForm({ employeeNo: '', name: '', departmentId: '', position: '' })
    },
    onError: (e: Error) => toast.error(toUserFriendlyMessage(e)),
  })
  const list = data?.list ?? []
  const columns: Column<HrEmployee>[] = [
    { key: 'employeeNo', title: t('colEmployeeNo'), render: (e) => e.employeeNo },
    { key: 'name', title: t('colName'), render: (e) => e.name },
    { key: 'departmentId', title: t('colDepartment'), render: (e) => e.departmentId },
    { key: 'position', title: t('colPosition'), render: (e) => e.position ?? '-' },
  ]
  return (
    <Section title={t('tabEmployees')}>
      <div className="flex flex-wrap items-end gap-2">
        <label className="font-[weight:inherit] text-body">
          {t('colEmployeeNo')}
          <Input
            className={`${inputCls} h-auto w-auto`}
            value={form.employeeNo}
            onChange={(e) => setForm({ ...form, employeeNo: e.target.value })}
          />
        </label>
        <label className="font-[weight:inherit] text-body">
          {t('colName')}
          <Input
            className={`${inputCls} h-auto w-auto`}
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
          />
        </label>
        <label className="font-[weight:inherit] text-body">
          {t('colDepartment')}
          <Input
            className={`${inputCls} h-auto w-auto`}
            value={form.departmentId}
            onChange={(e) => setForm({ ...form, departmentId: e.target.value })}
          />
        </label>
        <label className="font-[weight:inherit] text-body">
          {t('colPosition')}
          <Input
            className={`${inputCls} h-auto w-auto`}
            value={form.position}
            onChange={(e) => setForm({ ...form, position: e.target.value })}
          />
        </label>
        <HasPermi code={`${PERM}:manage`}>
          <Button size="sm" disabled={createMut.isPending} onClick={() => createMut.mutate()}>
            {t('add')}
          </Button>
        </HasPermi>
      </div>
      <DataTable<HrEmployee>
        className="font-[weight:inherit] text-body"
        columns={columns}
        data={list}
        rowKey={(e) => e.id}
        loading={isLoading}
        emptyState={t('noData')}
        rowClassName="even:bg-muted-soft"
      />
    </Section>
  )
}
