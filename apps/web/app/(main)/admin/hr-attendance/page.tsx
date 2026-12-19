// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { useTranslations } from 'next-intl'
import {
  Users,
  CalendarClock,
  BarChart3,
  ClipboardList,
  FileText,
  Play,
  Settings,
  Calculator,
  RefreshCw,
  Fingerprint,
  CalendarRange,
} from 'lucide-react'

import { Tabs, TabsList, TabsTrigger } from '@ihui/ui-react'
import { FeaturePageShell } from '@/components/layout'

import { DepartmentsTab, EmployeesTab } from './org-tabs'
import { RuleTab, RecordsTab, StatsTab } from './attendance-tabs'
import { LeaveTab } from './leave-tab'
import { MonthlyTab, PayrollTab } from './payroll-tabs'
import { SalaryConfigTab } from './salary-config-tab'
import { SyncPanel } from './sync-panel'
import { PunchFixTab } from './punch-fix-tab'
import { LeaveBalanceTab } from './leave-balance-tab'

type TabKey =
  | 'departments'
  | 'employees'
  | 'rule'
  | 'records'
  | 'stats'
  | 'leave'
  | 'leaveBalance'
  | 'punchFix'
  | 'monthly'
  | 'salaryConfig'
  | 'payroll'
  | 'sync'

export default function HrAttendancePage() {
  const t = useTranslations('hrAttendance')
  const [tab, setTab] = React.useState<TabKey>('departments')
  const [deptId, setDeptId] = React.useState('')

  const tabs: Array<{ key: TabKey; label: string; icon: React.ReactNode }> = [
    { key: 'departments', label: t('tabDepartments'), icon: <Users className="h-4 w-4" /> },
    { key: 'employees', label: t('tabEmployees'), icon: <Users className="h-4 w-4" /> },
    { key: 'rule', label: t('tabRule'), icon: <CalendarClock className="h-4 w-4" /> },
    { key: 'records', label: t('tabRecords'), icon: <ClipboardList className="h-4 w-4" /> },
    { key: 'stats', label: t('tabStats'), icon: <BarChart3 className="h-4 w-4" /> },
    { key: 'leave', label: t('tabLeave'), icon: <FileText className="h-4 w-4" /> },
    {
      key: 'leaveBalance',
      label: t('tabLeaveBalance'),
      icon: <CalendarRange className="h-4 w-4" />,
    },
    { key: 'punchFix', label: t('tabPunchFix'), icon: <Fingerprint className="h-4 w-4" /> },
    { key: 'monthly', label: t('tabMonthly'), icon: <Play className="h-4 w-4" /> },
    { key: 'salaryConfig', label: t('tabSalaryConfig'), icon: <Settings className="h-4 w-4" /> },
    { key: 'payroll', label: t('tabPayroll'), icon: <Calculator className="h-4 w-4" /> },
    { key: 'sync', label: t('tabSync'), icon: <RefreshCw className="h-4 w-4" /> },
  ]

  return (
    // 2026-11-16 接入统一子功能页外壳:BackButton + 手写 h1 收编为页头卡,
    // 自动带上「人事部」返回 chip(取 hrHub.title,与域入口页大标题恒等)。
    // 10 个 tabs 内容区原样保留。
    <FeaturePageShell title={t('title')} icon={Users} domain="hr">
      {/* 2026-12-13 收编:原先这里是一组 useState + 手写 <button> 的「下划线选中」Tab。
          它语义上就是 Tab(该有 role=tab、方向键切换、aria-selected 那套契约),但因为
          TabsList 当时只有胶囊一档,只能手写。Tabs 补上 underline 档后,mount 进来:
          受控 value 与 setTab 一一对应,内容区仍走各自的 {tab === 'x' && <XTab/>} 不变。
          border-b-0 压掉 underline 档自带的容器底边线 —— 本页 Tab 组原本没有那条线。 */}
      {/* 2026-12-13 修类型:Tabs 的 onValueChange 签名是 (value: string) => void(Radix 固定),
          而 setTab 是 Dispatch<SetStateAction<TabKey>> —— 直接透传会被 string 拓宽后判不兼容。
          回传值只可能来自本组 TabsTrigger(value 全取自 tabs 数组),故断言回 TabKey 是安全的。 */}
      <Tabs value={tab} onValueChange={(v) => setTab(v as TabKey)}>
        <TabsList variant="underline" className="flex-wrap border-b-0">
          {tabs.map((tb) => (
            <TabsTrigger
              key={tb.key}
              value={tb.key}
              className="gap-1 data-[state=active]:text-primary"
            >
              {tb.icon}
              {tb.label}
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>

      {tab === 'departments' && <DepartmentsTab t={t} />}
      {tab === 'employees' && <EmployeesTab t={t} />}
      {tab === 'rule' && <RuleTab t={t} deptId={deptId} setDeptId={setDeptId} />}
      {tab === 'records' && <RecordsTab t={t} deptId={deptId} setDeptId={setDeptId} />}
      {tab === 'stats' && <StatsTab t={t} deptId={deptId} setDeptId={setDeptId} />}
      {tab === 'leave' && <LeaveTab t={t} />}
      {tab === 'leaveBalance' && <LeaveBalanceTab t={t} />}
      {tab === 'punchFix' && <PunchFixTab t={t} />}
      {tab === 'monthly' && <MonthlyTab t={t} />}
      {tab === 'salaryConfig' && <SalaryConfigTab t={t} />}
      {tab === 'payroll' && <PayrollTab t={t} />}
      {tab === 'sync' && <SyncPanel t={t} />}
    </FeaturePageShell>
  )
}
