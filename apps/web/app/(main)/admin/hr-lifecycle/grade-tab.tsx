// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * 职级 tab(2026-11-24 九波):字典维护 + 授予 + 分布。走 /api/hr-grade。
 */
import { toUserFriendlyMessage } from '@ihui/shared/utils'
import * as React from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { toast } from '@/components/common/Toaster'
import { RefreshCw } from 'lucide-react'

import { Button, NativeSelect, Input, ShareGlyph } from '@ihui/ui-react'
import { api } from './types'
import { Card, Empty, Badge, field, btnGhost } from './ui'
import { DataTable, type Column } from '@/components/data/DataTable'

const GRADE = '/api/hr-grade'

type Row = Record<string, unknown>
function rowsOf(v: unknown): Row[] {
  if (Array.isArray(v)) return v as Row[]
  const o = v as { rows?: Row[]; list?: Row[] }
  return o?.rows ?? o?.list ?? []
}

export function GradeTab() {
  const t = useTranslations('hrGap')
  const qc = useQueryClient()
  const [code, setCode] = React.useState('')
  const [name, setName] = React.useState('')
  const [level, setLevel] = React.useState('1')
  const [employeeId, setEmployeeId] = React.useState('')
  const [gradeId, setGradeId] = React.useState('')
  const [effectiveFrom, setEffectiveFrom] = React.useState(new Date().toISOString().slice(0, 10))
  const [reason, setReason] = React.useState('promotion')

  const gradesQ = useQuery({
    queryKey: ['hrg', 'grades'],
    queryFn: () => api<unknown>(`${GRADE}/grades`),
  })
  const distQ = useQuery({
    queryKey: ['hrg', 'distribution'],
    queryFn: () => api<unknown>(`${GRADE}/distribution`),
  })
  const employeesQ = useQuery({
    queryKey: ['hr', 'employees'],
    queryFn: () => api<unknown>('/api/hr-attendance/employees'),
  })
  const grades = rowsOf(gradesQ.data)
  const dist = rowsOf(distQ.data)
  const employees = rowsOf(employeesQ.data)

  const invalidate = () => qc.invalidateQueries({ queryKey: ['hrg'] })
  const create = useMutation({
    mutationFn: () =>
      api(`${GRADE}/grades`, {
        method: 'POST',
        body: JSON.stringify({ code: code.trim(), name: name.trim(), level: Number(level) || 1 }),
      }),
    onSuccess: () => {
      toast.success(t('done'))
      setCode('')
      setName('')
      invalidate()
    },
    onError: (e: Error) => toast.error(toUserFriendlyMessage(e)),
  })
  const grant = useMutation({
    mutationFn: () =>
      api(`${GRADE}/grant`, {
        method: 'POST',
        body: JSON.stringify({ employeeId, gradeId, effectiveFrom, reason }),
      }),
    onSuccess: () => {
      toast.success(t('done'))
      invalidate()
    },
    onError: (e: Error) => toast.error(toUserFriendlyMessage(e)),
  })
  const retire = useMutation({
    mutationFn: (id: string) =>
      api(`${GRADE}/grades/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status: 'retired' }),
      }),
    onSuccess: () => {
      toast.success(t('done'))
      invalidate()
    },
    onError: (e: Error) => toast.error(toUserFriendlyMessage(e)),
  })

  const columns: Column<Row>[] = [
    { key: 'code', title: t('colCode'), render: (g) => String(g.code) },
    { key: 'name', title: t('colName'), render: (g) => String(g.name) },
    {
      key: 'level',
      title: t('gradeLevel'),
      align: 'right',
      render: (g) => <span className="tabular-nums">{String(g.level)}</span>,
    },
    { key: 'status', title: t('colStatus'), render: (g) => <Badge status={String(g.status)} /> },
    {
      key: 'actions',
      title: t('colActions'),
      render: (g) =>
        g.status === 'active' ? (
          <Button
            variant="bare"
            size="auto"
            className={btnGhost}
            disabled={retire.isPending}
            onClick={() => retire.mutate(String(g.id))}
          >
            {t('perfCloseCycle')}
          </Button>
        ) : null,
    },
  ]

  return (
    <div className="space-y-3">
      <Card
        title={t('gradeCreateTitle')}
        actions={
          <Button variant="bare" size="auto" className={btnGhost} onClick={() => gradesQ.refetch()}>
            <RefreshCw className="h-3 w-3" />
            {t('refresh')}
          </Button>
        }
      >
        <div className="mb-3 flex flex-wrap items-end gap-2">
          <Input
            className={`${field} h-auto w-auto`}
            placeholder={t('colCode')}
            value={code}
            onChange={(e) => setCode(e.target.value)}
          />
          <Input
            className={`${field} h-auto w-auto`}
            placeholder={t('colName')}
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
          <Input
            className={`${field} w-20 h-auto`}
            type="number"
            min="1"
            placeholder={t('gradeLevel')}
            value={level}
            onChange={(e) => setLevel(e.target.value)}
          />
          <Button
            size="sm"
            disabled={!code.trim() || !name.trim() || create.isPending}
            onClick={() => create.mutate()}
          >
            {t('create')}
          </Button>
        </div>
        <DataTable<Row>
          columns={columns}
          data={grades}
          rowKey={(g) => String(g.id)}
          loading={gradesQ.isLoading}
          emptyState={<Empty text={t('noData')} />}
          rowClassName="even:bg-muted/30"
        />
      </Card>

      <Card title={t('gradeGrantTitle')}>
        <div className="mb-2 flex flex-wrap items-end gap-2">
          <NativeSelect
            className={field}
            value={employeeId}
            onChange={(e) => setEmployeeId(e.target.value)}
          >
            <option value="">{t('pickEmployee')}</option>
            {employees.map((emp) => (
              <option key={String(emp.id)} value={String(emp.id)}>
                {String(emp.name ?? emp.id)}
              </option>
            ))}
          </NativeSelect>
          <NativeSelect
            className={field}
            value={gradeId}
            onChange={(e) => setGradeId(e.target.value)}
          >
            <option value="">{t('pickGrade')}</option>
            {grades
              .filter((g) => g.status === 'active')
              .map((g) => (
                <option key={String(g.id)} value={String(g.id)}>
                  {String(g.code)} {String(g.name)}
                </option>
              ))}
          </NativeSelect>
          <Input
            type="date"
            className={`${field} h-auto w-auto`}
            value={effectiveFrom}
            onChange={(e) => setEffectiveFrom(e.target.value)}
          />
          <NativeSelect
            className={field}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
          >
            {['hire', 'promotion', 'transfer', 'demotion', 'other'].map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </NativeSelect>
          <Button
            size="sm"
            disabled={!employeeId || !gradeId || grant.isPending}
            onClick={() => grant.mutate()}
          >
            <ShareGlyph className="h-3.5 w-3.5" />
            {t('gradeGrantTitle')}
          </Button>
        </div>
      </Card>

      <Card title={t('gradeDistTitle')}>
        {dist.length === 0 ? (
          <Empty text={t('noData')} />
        ) : (
          <div className="flex flex-wrap gap-2">
            {dist.map((d) => (
              <div
                key={String(d.gradeCode)}
                className="font-[weight:inherit] rounded-md px-3 py-1.5 text-label"
              >
                <b>{d.gradeCode ? String(d.gradeCode) : '-'}</b>
                <span className="ml-1 tabular-nums text-muted-foreground">{String(d.count)}</span>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
