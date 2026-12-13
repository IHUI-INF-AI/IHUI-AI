// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { useTranslations } from 'next-intl'
import { toast } from 'sonner'

import { HasPermi } from '@/components/auth/HasPermi'
import { Button } from '@ihui/ui-react'

import { DepartmentSelect } from './department-select'
import { api, PERM, RESOURCE } from './helpers'
import { inputCls } from './ui'
import { Section } from './section'
import type { HrAttendanceRecord, HrAttendanceRuleDto, ListData } from './types'
import { AdminTable } from '@/components/common'

export function RuleTab({
  t,
  deptId,
  setDeptId,
}: {
  t: ReturnType<typeof useTranslations>
  deptId: string
  setDeptId: (v: string) => void
}) {
  const qc = useQueryClient()
  const { data, isLoading } = useQuery({
    queryKey: ['hr', 'rule', deptId],
    enabled: Boolean(deptId),
    queryFn: () =>
      api<{ rule: HrAttendanceRuleDto | null }>(
        `${RESOURCE}/attendance/rule?departmentId=${deptId}`,
      ),
  })
  const rule = data?.rule ?? null
  const [form, setForm] = React.useState({
    lateAfter: '',
    earlyBefore: '',
    absentAfter: '',
    workdays: '127',
    enabled: true,
  })
  React.useEffect(() => {
    if (rule)
      setForm({
        lateAfter: rule.lateAfter ?? '',
        earlyBefore: rule.earlyBefore ?? '',
        absentAfter: rule.absentAfter ?? '',
        workdays: String(rule.workdays),
        enabled: rule.enabled,
      })
  }, [rule])
  const upsertMut = useMutation({
    mutationFn: () =>
      api(`${RESOURCE}/attendance/rule`, {
        method: 'PUT',
        body: JSON.stringify({
          departmentId: deptId,
          lateAfter: form.lateAfter || null,
          earlyBefore: form.earlyBefore || null,
          absentAfter: form.absentAfter || null,
          workdays: Number(form.workdays) || 127,
          enabled: form.enabled,
        }),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['hr', 'rule', deptId] })
      toast.success(t('updateSuccess'))
    },
    onError: (e: Error) => toast.error(e.message),
  })
  return (
    <Section title={t('tabRule')}>
      <div className="flex items-end gap-2">
        <DepartmentSelect label={t('colDepartment')} value={deptId} onChange={setDeptId} />
      </div>
      {!deptId ? (
        <p className="text-muted-foreground">{t('noData')}</p>
      ) : isLoading ? (
        <p className="text-muted-foreground">{t('loading')}</p>
      ) : (
        <div className="flex flex-wrap items-end gap-2">
          <label className="font-[weight:inherit] text-body">
            {t('ruleLateAfter')}
            <input
              className={inputCls}
              value={form.lateAfter}
              placeholder="HH:MM"
              onChange={(e) => setForm({ ...form, lateAfter: e.target.value })}
            />
          </label>
          <label className="font-[weight:inherit] text-body">
            {t('ruleEarlyBefore')}
            <input
              className={inputCls}
              value={form.earlyBefore}
              placeholder="HH:MM"
              onChange={(e) => setForm({ ...form, earlyBefore: e.target.value })}
            />
          </label>
          <label className="font-[weight:inherit] text-body">
            {t('ruleAbsentAfter')}
            <input
              className={inputCls}
              value={form.absentAfter}
              placeholder="HH:MM"
              onChange={(e) => setForm({ ...form, absentAfter: e.target.value })}
            />
          </label>
          <label className="font-[weight:inherit] text-body">
            {t('ruleWorkdays')}
            <input
              className={inputCls}
              value={form.workdays}
              onChange={(e) => setForm({ ...form, workdays: e.target.value })}
            />
          </label>
          <label className="font-[weight:inherit] text-body flex items-center gap-1">
            <input
              type="checkbox"
              checked={form.enabled}
              onChange={(e) => setForm({ ...form, enabled: e.target.checked })}
            />
            {t('ruleEnabled')}
          </label>
          <HasPermi code={`${PERM}:manage`}>
            <Button size="sm" disabled={upsertMut.isPending} onClick={() => upsertMut.mutate()}>
              {t('save')}
            </Button>
          </HasPermi>
        </div>
      )}
    </Section>
  )
}

export function RecordsTab({
  t,
  deptId,
  setDeptId,
}: {
  t: ReturnType<typeof useTranslations>
  deptId: string
  setDeptId: (v: string) => void
}) {
  const { data, isLoading } = useQuery({
    queryKey: ['hr', 'records', deptId],
    queryFn: () =>
      api<ListData<HrAttendanceRecord>>(`${RESOURCE}/attendance/records?departmentId=${deptId}`),
  })
  const list = data?.list ?? []
  return (
    <Section title={t('tabRecords')}>
      <DepartmentSelect label={t('colDepartment')} value={deptId} onChange={setDeptId} />
      {!deptId ? (
        <p className="text-muted-foreground">{t('noData')}</p>
      ) : isLoading ? (
        <p className="text-muted-foreground">{t('loading')}</p>
      ) : list.length === 0 ? (
        <p className="text-muted-foreground">{t('noData')}</p>
      ) : (
        <AdminTable className="font-[weight:inherit] w-full text-body">
          <thead>
            <tr className="text-left text-muted-foreground">
              <th className="px-2 py-1">{t('colDate')}</th>
              <th className="px-2 py-1">{t('colEmployeeNo')}</th>
              <th className="px-2 py-1">{t('colCheckIn')}</th>
              <th className="px-2 py-1">{t('colCheckOut')}</th>
              <th className="px-2 py-1">{t('colStatus')}</th>
            </tr>
          </thead>
          <tbody>
            {list.map((r) => (
              <tr key={r.id} className="even:bg-muted/30">
                <td className="px-2 py-1">{r.date}</td>
                <td className="px-2 py-1">{r.employeeId}</td>
                <td className="px-2 py-1">{r.checkInTime ?? '-'}</td>
                <td className="px-2 py-1">{r.checkOutTime ?? '-'}</td>
                <td className="px-2 py-1">
                  {t(
                    `status${r.status.charAt(0).toUpperCase()}${r.status.slice(1)}` as 'statusPresent',
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </AdminTable>
      )}
    </Section>
  )
}

export function StatsTab({
  t,
  deptId,
  setDeptId,
}: {
  t: ReturnType<typeof useTranslations>
  deptId: string
  setDeptId: (v: string) => void
}) {
  const { data, isLoading } = useQuery({
    queryKey: ['hr', 'stats', deptId],
    queryFn: () =>
      api<{ stats: { total: number; byStatus: Record<string, number> } }>(
        `${RESOURCE}/attendance/stats?departmentId=${deptId}`,
      ),
  })
  return (
    <Section title={t('tabStats')}>
      <DepartmentSelect label={t('colDepartment')} value={deptId} onChange={setDeptId} />
      {!deptId ? (
        <p className="text-muted-foreground">{t('noData')}</p>
      ) : isLoading ? (
        <p className="text-muted-foreground">{t('loading')}</p>
      ) : (
        <div className="flex gap-3">
          {Object.entries(data?.stats.byStatus ?? {}).map(([k, v]) => (
            <div key={k} className="rounded-lg border px-3 py-2 text-center">
              <div className="text-lg font-bold">{v}</div>
              <div className="font-[weight:inherit] text-label text-muted-foreground">
                {t(`status${k.charAt(0).toUpperCase()}${k.slice(1)}` as 'statusPresent')}
              </div>
            </div>
          ))}
        </div>
      )}
    </Section>
  )
}
