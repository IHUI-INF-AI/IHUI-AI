// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/** 薪资配置面板：员工薪资 / 社保费率 / 个税专项附加扣除。 */

import { toUserFriendlyMessage } from '@ihui/shared/utils'
import * as React from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { type useTranslations } from 'next-intl'
import { toast } from '@/components/common/Toaster'
import { Settings } from 'lucide-react'

import { HasPermi } from '@/components/auth/HasPermi'
import { Button, Tabs, TabsList, TabsTrigger, NativeSelect, Input } from '@ihui/ui-react'
import { apiOrThrow as api } from '@/lib/api'
import { RESOURCE as ATT_RESOURCE } from './helpers'
import { DataTable } from '@/components/data/DataTable'

const HR_SAL_CFG = '/api/hr-salary-config'
const PAY_PERM = 'hr:payroll'

const inputCls =
  'rounded-md border border-line-container bg-background px-2 py-1 text-sm focus:outline focus:outline-2 focus:outline-offset-0 focus:outline-line-focus'

type TFunc = ReturnType<typeof useTranslations>

// ---------------------------------------------------------------------------
// 薪资配置
// ---------------------------------------------------------------------------

interface SalaryConfigRow {
  id: string
  employeeId: string
  baseSalary: string
  fixedAllowance: string
  otBase: string | null
  insuranceBase: string | null
  housingFundRate: string | null
  effectiveFrom: string
  effectiveTo: string | null
}

interface InsuranceRateRow {
  id: string
  regionName: string
  effectiveYear: number
  pensionPersonal: string | null
  medicalPersonal: string | null
  unemploymentPersonal: string | null
  housingFundRate: string | null
  enabled: boolean
}

/** 薪资配置区的子 Tab 键。提成别名前它是内联联合,在 state、数组、断言三处各抄一遍。 */
type SubTabKey = 'emp' | 'ins' | 'tax'

export function SalaryConfigTab({ t }: { t: TFunc }) {
  const qc = useQueryClient()
  const [subTab, setSubTab] = React.useState<SubTabKey>('emp')

  // 员工列表(HR 选员工用,替代手填 UUID —— HR 不知道员工 UUID)
  const employeesQuery = useQuery({
    queryKey: ['hr', 'employees', 'forSalary'],
    queryFn: () =>
      api<{ list: Array<{ id: string; name: string; employeeNo: string }> }>(
        `${ATT_RESOURCE}/employees`,
      ),
  })
  const employeeOptions = employeesQuery.data?.list ?? []

  // ---- 员工薪资 ----
  const [empId, setEmpId] = React.useState('')
  const empQuery = useQuery({
    queryKey: ['hr', 'salaryCfg', empId],
    enabled: Boolean(empId),
    queryFn: () => api<{ rows: SalaryConfigRow[] }>(`${HR_SAL_CFG}/employees?employeeId=${empId}`),
  })

  const [empForm, setEmpForm] = React.useState({
    employeeId: '',
    baseSalary: '',
    fixedAllowance: '0',
    otBase: '',
    insuranceBase: '',
    housingFundRate: '',
    effectiveFrom: new Date().toISOString().slice(0, 10),
  })
  const addEmpMut = useMutation({
    mutationFn: () =>
      api(`${HR_SAL_CFG}/employees`, {
        method: 'POST',
        body: JSON.stringify({
          employeeId: empForm.employeeId,
          baseSalary: empForm.baseSalary,
          fixedAllowance: empForm.fixedAllowance || '0',
          otBase: empForm.otBase || undefined,
          insuranceBase: empForm.insuranceBase || undefined,
          housingFundRate: empForm.housingFundRate || undefined,
          effectiveFrom: empForm.effectiveFrom,
        }),
      }),
    onSuccess: () => {
      toast.success(t('salaryCfgSaved'))
      setEmpId(empForm.employeeId)
      qc.invalidateQueries({ queryKey: ['hr', 'salaryCfg'] })
    },
    onError: (e: Error) => toast.error(toUserFriendlyMessage(e)),
  })

  // ---- 社保费率 ----
  const insQuery = useQuery({
    queryKey: ['hr', 'insRates'],
    queryFn: () => api<{ rows: InsuranceRateRow[] }>(`${HR_SAL_CFG}/insurance`),
  })

  const [insForm, setInsForm] = React.useState({
    regionName: '',
    effectiveYear: new Date().getFullYear(),
    pensionPersonal: '',
    medicalPersonal: '',
    unemploymentPersonal: '',
    housingFundRate: '',
  })
  const addInsMut = useMutation({
    mutationFn: () =>
      api(`${HR_SAL_CFG}/insurance`, {
        method: 'POST',
        body: JSON.stringify({
          regionName: insForm.regionName,
          effectiveYear: Number(insForm.effectiveYear),
          pensionPersonal: insForm.pensionPersonal || undefined,
          medicalPersonal: insForm.medicalPersonal || undefined,
          unemploymentPersonal: insForm.unemploymentPersonal || undefined,
          housingFundRate: insForm.housingFundRate || undefined,
        }),
      }),
    onSuccess: () => {
      toast.success(t('insRateSaved'))
      qc.invalidateQueries({ queryKey: ['hr', 'insRates'] })
    },
    onError: (e: Error) => toast.error(toUserFriendlyMessage(e)),
  })

  // ---- 个税扣除 ----
  const [taxEmpId, setTaxEmpId] = React.useState('')
  const taxQuery = useQuery({
    queryKey: ['hr', 'taxProfile', taxEmpId],
    enabled: Boolean(taxEmpId),
    queryFn: () => api<Record<string, unknown> | null>(`${HR_SAL_CFG}/tax-profile/${taxEmpId}`),
  })
  const [taxForm, setTaxForm] = React.useState({
    employeeId: '',
    childrenCount: '0',
    infantCount: '0',
    isOnlyChild: true,
    housingType: 'none' as 'none' | 'rent' | 'loan',
    housingRentAmount: '',
    otherMonthlyDeduction: '0',
  })
  const saveTaxMut = useMutation({
    mutationFn: () =>
      api(`${HR_SAL_CFG}/tax-profile`, {
        method: 'POST',
        body: JSON.stringify({
          employeeId: taxForm.employeeId || taxEmpId,
          childrenCount: Number(taxForm.childrenCount) || 0,
          infantCount: Number(taxForm.infantCount) || 0,
          isOnlyChild: taxForm.isOnlyChild,
          housingType: taxForm.housingType,
          housingRentAmount: taxForm.housingRentAmount || undefined,
          otherMonthlyDeduction: taxForm.otherMonthlyDeduction || '0',
        }),
      }),
    onSuccess: () => {
      toast.success(t('taxProfileSaved'))
      setTaxEmpId(taxForm.employeeId)
      qc.invalidateQueries({ queryKey: ['hr', 'taxProfile'] })
    },
    onError: (e: Error) => toast.error(toUserFriendlyMessage(e)),
  })

  // 保存成功或切换员工后,回填已有扣除信息
  React.useEffect(() => {
    const tp = taxQuery.data
    if (tp) {
      setTaxForm((f) => ({
        ...f,
        childrenCount: String(tp['childrenCount'] ?? f.childrenCount),
        infantCount: String(tp['infantCount'] ?? f.infantCount),
        isOnlyChild: Boolean(tp['isOnlyChild'] ?? f.isOnlyChild),
        housingType: (tp['housingType'] as 'none' | 'rent' | 'loan') ?? f.housingType,
        housingRentAmount: tp['housingRentAmount']
          ? String(tp['housingRentAmount'])
          : f.housingRentAmount,
        otherMonthlyDeduction: String(tp['otherMonthlyDeduction'] ?? f.otherMonthlyDeduction),
      }))
    }
  }, [taxQuery.data])

  const subTabs: Array<{ key: SubTabKey; label: string; icon: React.ReactNode }> = [
    { key: 'emp', label: t('subTabEmpSalary'), icon: <Settings className="h-3 w-3" /> },
    { key: 'ins', label: t('subTabInsurance'), icon: <Settings className="h-3 w-3" /> },
    { key: 'tax', label: t('subTabTax'), icon: <Settings className="h-3 w-3" /> },
  ]

  return (
    <section className="space-y-3">
      <h2 className="flex items-center gap-2 section-title">
        <Settings className="h-4 w-4 text-primary" />
        {t('tabSalaryConfig')}
      </h2>
      {/* 2026-12-13 收编:同页的子 Tab 组,原手写 <button> → Tabs underline 档。 */}
      {/* 2026-12-13 修类型:Tabs 的 onValueChange 是 (value: string) => void(Radix 固定),
          不能直接透传 Dispatch<SetStateAction<SubTabKey>>。回传值只来自本组 TabsTrigger
          (value 全取自 subTabs 数组),断言回 SubTabKey 安全。 */}
      <Tabs value={subTab} onValueChange={(v) => setSubTab(v as SubTabKey)}>
        <TabsList variant="bar">
          {subTabs.map((st) => (
            <TabsTrigger
              key={st.key}
              value={st.key}
              className="gap-1 data-[state=active]:text-primary"
            >
              {st.icon}
              {st.label}
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>

      {subTab === 'emp' && (
        <div className="space-y-2">
          <div className="flex flex-wrap items-end gap-2">
            <label className="font-[weight:inherit] text-body">
              {t('colEmployee')}
              <NativeSelect
                className={inputCls}
                value={empForm.employeeId}
                onChange={(e) => {
                  setEmpForm({ ...empForm, employeeId: e.target.value })
                  if (e.target.value) setEmpId(e.target.value)
                }}
              >
                <option value="">— {t('colSelectEmployee')} —</option>
                {employeeOptions.map((e) => (
                  <option key={e.id} value={e.id}>
                    {e.employeeNo} · {e.name}
                  </option>
                ))}
              </NativeSelect>
            </label>
            <label className="font-[weight:inherit] text-body">
              {t('colBaseSalary')}
              <Input
                className={`${inputCls} h-auto w-auto`}
                value={empForm.baseSalary}
                onChange={(e) => setEmpForm({ ...empForm, baseSalary: e.target.value })}
                placeholder="8000.00"
              />
            </label>
            <label className="font-[weight:inherit] text-body">
              {t('colFixedAllowance')}
              <Input
                className={`${inputCls} h-auto w-auto`}
                value={empForm.fixedAllowance}
                onChange={(e) => setEmpForm({ ...empForm, fixedAllowance: e.target.value })}
              />
            </label>
            <label className="font-[weight:inherit] text-body">
              {t('colOtBase')}
              <Input
                className={`${inputCls} h-auto w-auto`}
                value={empForm.otBase}
                onChange={(e) => setEmpForm({ ...empForm, otBase: e.target.value })}
                placeholder={t('phOptional')}
              />
            </label>
            <label className="font-[weight:inherit] text-body">
              {t('colInsuranceBase')}
              <Input
                className={`${inputCls} h-auto w-auto`}
                value={empForm.insuranceBase}
                onChange={(e) => setEmpForm({ ...empForm, insuranceBase: e.target.value })}
                placeholder={t('phOptional')}
              />
            </label>
            <label className="font-[weight:inherit] text-body">
              {t('colFundRate')}
              <Input
                className={`${inputCls} h-auto w-auto`}
                value={empForm.housingFundRate}
                onChange={(e) => setEmpForm({ ...empForm, housingFundRate: e.target.value })}
                placeholder="0.12"
              />
            </label>
            <label className="font-[weight:inherit] text-body">
              {t('colEffectiveFrom')}
              <Input
                className={`${inputCls} h-auto w-auto`}
                type="date"
                value={empForm.effectiveFrom}
                onChange={(e) => setEmpForm({ ...empForm, effectiveFrom: e.target.value })}
              />
            </label>
            <HasPermi code={`${PAY_PERM}:manage`}>
              <Button
                size="sm"
                disabled={addEmpMut.isPending || !empForm.employeeId || !empForm.baseSalary}
                onClick={() => addEmpMut.mutate()}
              >
                {t('save')}
              </Button>
            </HasPermi>
          </div>
          {empId && <EmpSalaryList data={empQuery.data?.rows ?? []} t={t} />}
        </div>
      )}

      {subTab === 'ins' && (
        <div className="space-y-2">
          <div className="flex flex-wrap items-end gap-2">
            <label className="font-[weight:inherit] text-body">
              {t('colRegion')}
              <Input
                className={`${inputCls} h-auto w-auto`}
                value={insForm.regionName}
                onChange={(e) => setInsForm({ ...insForm, regionName: e.target.value })}
                placeholder={t('phRegion')}
              />
            </label>
            <label className="font-[weight:inherit] text-body">
              {t('colYear')}
              <Input
                className={`${inputCls} h-auto w-auto`}
                type="number"
                value={insForm.effectiveYear}
                onChange={(e) => setInsForm({ ...insForm, effectiveYear: Number(e.target.value) })}
              />
            </label>
            <label className="font-[weight:inherit] text-body">
              {t('colPensionPersonal')}
              <Input
                className={`${inputCls} h-auto w-auto`}
                value={insForm.pensionPersonal}
                onChange={(e) => setInsForm({ ...insForm, pensionPersonal: e.target.value })}
                placeholder="0.08"
              />
            </label>
            <label className="font-[weight:inherit] text-body">
              {t('colMedicalPersonal')}
              <Input
                className={`${inputCls} h-auto w-auto`}
                value={insForm.medicalPersonal}
                onChange={(e) => setInsForm({ ...insForm, medicalPersonal: e.target.value })}
                placeholder="0.02"
              />
            </label>
            <label className="font-[weight:inherit] text-body">
              {t('colUnemploymentPersonal')}
              <Input
                className={`${inputCls} h-auto w-auto`}
                value={insForm.unemploymentPersonal}
                onChange={(e) => setInsForm({ ...insForm, unemploymentPersonal: e.target.value })}
                placeholder="0.005"
              />
            </label>
            <label className="font-[weight:inherit] text-body">
              {t('colFundRate')}
              <Input
                className={`${inputCls} h-auto w-auto`}
                value={insForm.housingFundRate}
                onChange={(e) => setInsForm({ ...insForm, housingFundRate: e.target.value })}
                placeholder="0.12"
              />
            </label>
            <HasPermi code={`${PAY_PERM}:manage`}>
              <Button
                size="sm"
                disabled={addInsMut.isPending || !insForm.regionName}
                onClick={() => addInsMut.mutate()}
              >
                {t('save')}
              </Button>
            </HasPermi>
          </div>
          <InsRateList
            data={insQuery.data?.rows ?? []}
            t={t}
            onEdit={(r) =>
              setInsForm({
                regionName: r.regionName,
                effectiveYear: r.effectiveYear,
                pensionPersonal: r.pensionPersonal ?? '',
                medicalPersonal: r.medicalPersonal ?? '',
                unemploymentPersonal: r.unemploymentPersonal ?? '',
                housingFundRate: r.housingFundRate ?? '',
              })
            }
          />
        </div>
      )}

      {subTab === 'tax' && (
        <div className="space-y-2">
          <div className="flex flex-wrap items-end gap-2">
            <label className="font-[weight:inherit] text-body">
              {t('colEmployee')}
              <NativeSelect
                className={inputCls}
                value={taxForm.employeeId}
                onChange={(e) => {
                  setTaxForm({ ...taxForm, employeeId: e.target.value })
                  if (e.target.value) setTaxEmpId(e.target.value)
                }}
              >
                <option value="">— {t('colSelectEmployee')} —</option>
                {employeeOptions.map((e) => (
                  <option key={e.id} value={e.id}>
                    {e.employeeNo} · {e.name}
                  </option>
                ))}
              </NativeSelect>
            </label>
            <label className="font-[weight:inherit] text-body">
              {t('colChildrenCount')}
              <Input
                className={`${inputCls} h-auto w-auto`}
                type="number"
                min="0"
                value={taxForm.childrenCount}
                onChange={(e) => setTaxForm({ ...taxForm, childrenCount: e.target.value })}
              />
            </label>
            <label className="font-[weight:inherit] text-body">
              {t('colInfantCount')}
              <Input
                className={`${inputCls} h-auto w-auto`}
                type="number"
                min="0"
                value={taxForm.infantCount}
                onChange={(e) => setTaxForm({ ...taxForm, infantCount: e.target.value })}
              />
            </label>
            <label className="flex items-center gap-1 text-body">
              <input
                type="checkbox"
                checked={taxForm.isOnlyChild}
                onChange={(e) => setTaxForm({ ...taxForm, isOnlyChild: e.target.checked })}
              />
              {t('colIsOnlyChild')}
            </label>
            <label className="font-[weight:inherit] text-body">
              {t('colHousingType')}
              <NativeSelect
                className={inputCls}
                value={taxForm.housingType}
                onChange={(e) =>
                  setTaxForm({
                    ...taxForm,
                    housingType: e.target.value as 'none' | 'rent' | 'loan',
                  })
                }
              >
                <option value="none">{t('housingNone')}</option>
                <option value="rent">{t('housingRent')}</option>
                <option value="loan">{t('housingLoan')}</option>
              </NativeSelect>
            </label>
            <label className="font-[weight:inherit] text-body">
              {t('colOtherDeduction')}
              <Input
                className={`${inputCls} h-auto w-auto`}
                value={taxForm.otherMonthlyDeduction}
                onChange={(e) => setTaxForm({ ...taxForm, otherMonthlyDeduction: e.target.value })}
              />
            </label>
            <HasPermi code={`${PAY_PERM}:manage`}>
              <Button
                size="sm"
                disabled={saveTaxMut.isPending || (!taxForm.employeeId && !taxEmpId)}
                onClick={() => saveTaxMut.mutate()}
              >
                {t('save')}
              </Button>
            </HasPermi>
          </div>
        </div>
      )}
    </section>
  )
}

function EmpSalaryList({ data, t }: { data: SalaryConfigRow[]; t: TFunc }) {
  if (data.length === 0) return <p className="text-muted-foreground">{t('noData')}</p>
  return (
    <DataTable<SalaryConfigRow>
      columns={[
        { key: 'baseSalary', title: t('colBaseSalary'), render: (r) => r.baseSalary },
        { key: 'fixedAllowance', title: t('colFixedAllowance'), render: (r) => r.fixedAllowance },
        { key: 'otBase', title: t('colOtBase'), render: (r) => r.otBase ?? '-' },
        {
          key: 'insuranceBase',
          title: t('colInsuranceBase'),
          render: (r) => r.insuranceBase ?? '-',
        },
        {
          key: 'housingFundRate',
          title: t('colFundRate'),
          render: (r) => r.housingFundRate ?? '-',
        },
        { key: 'effectiveFrom', title: t('colEffectiveFrom'), render: (r) => r.effectiveFrom },
        {
          key: 'effectiveTo',
          title: t('colEffectiveTo'),
          render: (r) => r.effectiveTo ?? t('openEnded'),
        },
      ]}
      data={data}
      rowKey={(r) => r.id}
      rowClassName="even:bg-muted/30"
    />
  )
}

function InsRateList({
  data,
  t,
  onEdit,
}: {
  data: InsuranceRateRow[]
  t: TFunc
  onEdit: (r: InsuranceRateRow) => void
}) {
  if (data.length === 0) return <p className="text-muted-foreground">{t('noData')}</p>
  return (
    <DataTable<InsuranceRateRow>
      columns={[
        { key: 'regionName', title: t('colRegion'), render: (r) => r.regionName },
        { key: 'effectiveYear', title: t('colYear'), render: (r) => r.effectiveYear },
        {
          key: 'pensionPersonal',
          title: t('colPensionPersonal'),
          render: (r) => r.pensionPersonal ?? '-',
        },
        {
          key: 'medicalPersonal',
          title: t('colMedicalPersonal'),
          render: (r) => r.medicalPersonal ?? '-',
        },
        {
          key: 'unemploymentPersonal',
          title: t('colUnemploymentPersonal'),
          render: (r) => r.unemploymentPersonal ?? '-',
        },
        {
          key: 'housingFundRate',
          title: t('colFundRate'),
          render: (r) => r.housingFundRate ?? '-',
        },
        { key: 'enabled', title: t('colEnabled'), render: (r) => (r.enabled ? '✓' : '✗') },
        {
          key: 'actions',
          title: t('colActions'),
          render: (r) => (
            <Button
              variant="bare"
              size="auto"
              className="text-primary hover:underline"
              onClick={() => onEdit(r)}
            >
              {t('edit')}
            </Button>
          ),
        },
      ]}
      data={data}
      rowKey={(r) => r.id}
      rowClassName="even:bg-muted/30"
    />
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
