// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top

// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
'use client'

import * as React from 'react'
import { NativeSelect } from '@ihui/ui-react'

import { useQuery } from '@tanstack/react-query'

import { api, RESOURCE } from './helpers'
import type { HrDepartment, ListData } from './types'
import { inputCls } from './ui'

const EMPTY_DEPARTMENTS: HrDepartment[] = []

/**
 * 部门选择器（2026-12-10）。
 *
 * 原「考勤规则 / 考勤明细 / 考勤统计」三个 tab 都让管理员手填部门 UUID，
 * 既记不住也容易填错。这里统一改成部门下拉，并在未选择时自动落到第一个部门，
 * 打开 tab 就能看到数据，不再先显示「暂无数据」。
 */
export function DepartmentSelect({
  value,
  onChange,
  label,
  emptyLabel,
}: {
  value: string
  onChange: (value: string) => void
  label: string
  emptyLabel?: string
}) {
  const { data } = useQuery({
    queryKey: ['hr', 'departments'],
    queryFn: () => api<ListData<HrDepartment>>(`${RESOURCE}/departments`),
  })
  const list = data?.list ?? EMPTY_DEPARTMENTS

  React.useEffect(() => {
    const first = list[0]
    if (!value && first) onChange(first.id)
  }, [value, list, onChange])

  return (
    <label className="font-[weight:inherit] text-body">
      {label}
      <NativeSelect
        className={`${inputCls} min-w-44`}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      >
        {!value ? <option value="">{emptyLabel ?? `${label}…`}</option> : null}
        {list.map((department) => (
          <option key={department.id} value={department.id}>
            {department.name}
          </option>
        ))}
      </NativeSelect>
    </label>
  )
}
