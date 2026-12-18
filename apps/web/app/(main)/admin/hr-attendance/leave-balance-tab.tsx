// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * 假期额度查询(2026-11-23 立)。
 *
 * 后端 GET /api/hr-daily/leave-balance 一直有,但前端没人接 —— HR 想知道
 * 「某人还剩几天年假」只能翻库。这里按 员工(+ 类型 + 年度) 出额度台账,
 * remaining 列是写入口维护的派生列(total - used - frozen),读它就不必前端再算。
 */

import * as React from 'react'
import { NativeSelect, Input } from '@ihui/ui-react'

import { useQuery } from '@tanstack/react-query'
import type { useTranslations } from 'next-intl'

import { RESOURCE, api } from './helpers'
import type { HrEmployee, ListData } from './types'
import { DataTable, type Column } from '@/components/data/DataTable'

const DAILY = '/api/hr-daily'
const field =
  'rounded-md border border-line-container bg-background px-2 py-1 text-sm focus:outline focus:outline-2 focus:outline-offset-0 focus:outline-line-focus'

interface LeaveBalanceRow {
  id: string
  employeeId: string
  leaveType: string
  year: number
  totalDays: number
  usedDays: number
  frozenDays: number
  remainingDays: number
}

export function LeaveBalanceTab({ t }: { t: ReturnType<typeof useTranslations> }) {
  const [employeeId, setEmployeeId] = React.useState('')
  const [leaveType, setLeaveType] = React.useState('')
  const [year, setYear] = React.useState(String(new Date().getFullYear()))

  const employeesQuery = useQuery({
    queryKey: ['hr', 'employees', 'for-balance'],
    queryFn: () => api<ListData<HrEmployee>>(RESOURCE + '/employees'),
  })
  const employees = employeesQuery.data?.list ?? []

  const listQuery = useQuery({
    queryKey: ['hr', 'leave-balance', employeeId, leaveType, year],
    queryFn: () => {
      const params = new URLSearchParams({ employeeId })
      if (leaveType.trim()) params.set('leaveType', leaveType.trim())
      if (/^\d{4}$/.test(year)) params.set('year', year)
      return api<{ list: LeaveBalanceRow[] }>(DAILY + '/leave-balance?' + params.toString())
    },
    enabled: employeeId !== '' && employeeId !== undefined,
  })
  const list = listQuery.data?.list ?? []

  const columns: Column<LeaveBalanceRow>[] = [
    { key: 'leaveType', title: t('leaveType'), render: (r) => r.leaveType },
    { key: 'year', title: t('year'), render: (r) => r.year },
    {
      key: 'totalDays',
      title: t('colTotalDays'),
      align: 'right',
      render: (r) => <span className="tabular-nums">{r.totalDays}</span>,
    },
    {
      key: 'usedDays',
      title: t('colUsedDays'),
      align: 'right',
      render: (r) => <span className="tabular-nums">{r.usedDays}</span>,
    },
    {
      key: 'frozenDays',
      title: t('colFrozenDays'),
      align: 'right',
      render: (r) => <span className="tabular-nums">{r.frozenDays}</span>,
    },
    {
      key: 'remainingDays',
      title: t('colRemainingDays'),
      align: 'right',
      render: (r) => <span className="font-medium tabular-nums">{r.remainingDays}</span>,
    },
  ]

  return (
    <section className="space-y-3">
      <h2 className="section-title">{t('tabLeaveBalance')}</h2>
      <div className="flex flex-wrap items-end gap-2 rounded-lg p-3">
        <label className="text-body">
          {t('colEmployee')}
          <NativeSelect
            className={field}
            value={employeeId}
            onChange={(e) => setEmployeeId(e.target.value)}
          >
            <option value="">{t('punchPickEmployee')}</option>
            {employees.map((e) => (
              <option key={e.id} value={e.id}>
                {e.employeeNo} · {e.name}
              </option>
            ))}
          </NativeSelect>
        </label>
        <label className="text-body">
          {t('leaveType')}
          <Input
            className={`${field} h-auto w-auto`}
            value={leaveType}
            onChange={(e) => setLeaveType(e.target.value)}
            placeholder={t('leaveTypePlaceholder')}
          />
        </label>
        <label className="text-body">
          {t('year')}
          <Input
            className={`${field + ' w-20'} h-auto`}
            value={year}
            onChange={(e) => setYear(e.target.value)}
            inputMode="numeric"
          />
        </label>
      </div>

      {employeeId === '' ? (
        <p className="text-muted-foreground">{t('punchPickEmployee')}</p>
      ) : (
        <DataTable
          columns={columns}
          data={list}
          rowKey={(r) => r.id}
          loading={listQuery.isLoading}
          emptyState={t('noData')}
        />
      )}
    </section>
  )
}

// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
