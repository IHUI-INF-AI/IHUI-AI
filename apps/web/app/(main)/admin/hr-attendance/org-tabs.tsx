// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { useTranslations } from 'next-intl'
import { toast } from 'sonner'
import { Plus } from 'lucide-react'

import { HasPermi } from '@/components/auth/HasPermi'
import { Button } from '@ihui/ui-react'

import { api, PERM, RESOURCE } from './helpers'
import { inputCls } from './ui'
import { Section } from './section'
import type { HrDepartment, HrEmployee, ListData } from './types'
import { AdminTable } from '@/components/common'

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
    onError: (e: Error) => toast.error(e.message),
  })
  const list = data?.list ?? []
  return (
    <Section title={t('tabDepartments')}>
      <div className="flex items-end gap-2">
        <label className="font-[weight:inherit] text-body">
          {t('colName')}
          <input className={inputCls} value={name} onChange={(e) => setName(e.target.value)} />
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
      {isLoading ? (
        <p className="text-muted-foreground">{t('loading')}</p>
      ) : list.length === 0 ? (
        <p className="text-muted-foreground">{t('noData')}</p>
      ) : (
        <AdminTable className="font-[weight:inherit] w-full text-body">
          <thead>
            <tr className="text-left text-muted-foreground">
              <th className="px-2 py-1">{t('colName')}</th>
              <th className="px-2 py-1">{t('colId')}</th>
            </tr>
          </thead>
          <tbody>
            {list.map((d) => (
              <tr key={d.id} className="even:bg-muted/30">
                <td className="px-2 py-1">{d.name}</td>
                <td className="px-2 py-1">{d.id}</td>
              </tr>
            ))}
          </tbody>
        </AdminTable>
      )}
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
    onError: (e: Error) => toast.error(e.message),
  })
  const list = data?.list ?? []
  return (
    <Section title={t('tabEmployees')}>
      <div className="flex flex-wrap items-end gap-2">
        <label className="font-[weight:inherit] text-body">
          {t('colEmployeeNo')}
          <input
            className={inputCls}
            value={form.employeeNo}
            onChange={(e) => setForm({ ...form, employeeNo: e.target.value })}
          />
        </label>
        <label className="font-[weight:inherit] text-body">
          {t('colName')}
          <input
            className={inputCls}
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
          />
        </label>
        <label className="font-[weight:inherit] text-body">
          {t('colDepartment')}
          <input
            className={inputCls}
            value={form.departmentId}
            onChange={(e) => setForm({ ...form, departmentId: e.target.value })}
          />
        </label>
        <label className="font-[weight:inherit] text-body">
          {t('colPosition')}
          <input
            className={inputCls}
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
      {isLoading ? (
        <p className="text-muted-foreground">{t('loading')}</p>
      ) : list.length === 0 ? (
        <p className="text-muted-foreground">{t('noData')}</p>
      ) : (
        <AdminTable className="font-[weight:inherit] w-full text-body">
          <thead>
            <tr className="text-left text-muted-foreground">
              <th className="px-2 py-1">{t('colEmployeeNo')}</th>
              <th className="px-2 py-1">{t('colName')}</th>
              <th className="px-2 py-1">{t('colDepartment')}</th>
              <th className="px-2 py-1">{t('colPosition')}</th>
            </tr>
          </thead>
          <tbody>
            {list.map((e) => (
              <tr key={e.id} className="even:bg-muted/30">
                <td className="px-2 py-1">{e.employeeNo}</td>
                <td className="px-2 py-1">{e.name}</td>
                <td className="px-2 py-1">{e.departmentId}</td>
                <td className="px-2 py-1">{e.position ?? '-'}</td>
              </tr>
            ))}
          </tbody>
        </AdminTable>
      )}
    </Section>
  )
}
