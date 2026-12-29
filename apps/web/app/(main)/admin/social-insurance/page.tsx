// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * 社保医保台账(2026-12-12 立)。
 *
 * 定位:用户已有社保医保在缴,系统里原来没有落脚点。本页解决三件事:
 *   1. 记:自己的参保口径(单位职工/灵活就业/居民)和每月实缴金额;
 *   2. 看:本月交没交、本年累计、哪个月断了;
 *   3. 提醒:单位职工口径下,长春当年费率是否齐全,缺项直接列出来。
 *
 * 真实申报/缴款仍走电子税务局,本页不代缴、不伪造凭证。
 */

import { ExternalLink } from '@/components/icons/lucide-safe'
import { useTranslations } from 'next-intl'
import { toFriendlyOr } from '@ihui/shared/utils/error-messages'
import * as React from 'react'
import { toast } from '@/components/common/Toaster'
import { AlertTriangle, CheckCircle2, Monitor, Plus, RefreshCw, Save, ShieldCheck } from 'lucide-react'

import { HasPermi } from '@/components/auth/HasPermi'
import { FeaturePageShell } from '@/components/layout'
import { Button, NativeSelect, Input } from '@ihui/ui-react'
import { apiOrThrow as api } from '@/lib/api'
import { bizThisMonthKey as thisMonth, bizTodayKey as today } from '@/lib/biz-day'
import { Badge, Card, btnGhost, field } from '../hr-lifecycle/ui'
import { DataTable, type Column } from '@/components/data/DataTable'
import { UnitWorkbench } from '@/components/social-insurance/unit-workbench'
import { PersonalOfficialPanel } from '@/components/social-insurance/personal-official-panel'
import { IconDeleteButton } from '@/components/common/row-delete-button'

const BASE = '/api/social-insurance'
const PERM = 'hr:payroll:manage'

type InsuredType = 'unit' | 'flexible' | 'resident'
type PayStatus = 'paid' | 'pending' | 'failed'

interface Profile {
  id: string
  insuredName: string
  insuredType: InsuredType
  insuredIdCard?: string | null
  insuredPhone?: string | null
  regionName: string
  pensionStatus: string
  medicalStatus: string
  pensionBase: string | null
  medicalBase: string | null
  monthlyPension: string | null
  monthlyMedical: string | null
  payDay: number
  startMonth: string | null
  note: string | null
  enabled: boolean
}

interface Payment {
  id: string
  periodMonth: string
  pensionAmount: string
  medicalAmount: string
  totalAmount: string
  status: PayStatus
  paidAt: string | null
  voucherNo: string | null
  source: string
  note: string | null
}

interface ArrearsItem {
  periodMonth: string
  insurance: 'pension' | 'medical' | 'both'
  label: string
  amount: number | null
  guidance: string
}

interface Summary {
  profile: Profile | null
  currentMonth: string
  currentPayment: Payment | null
  currentMonthStatus: string
  year: string
  yearPaid: string
  expectedMonths: string[]
  missingMonths: string[]
  arrears: ArrearsItem[]
  hasArrears: boolean
  hasMedicalArrears: boolean
  payments: Payment[]
  unitRate: {
    regionName: string
    effectiveYear: number
    ready: boolean
    issues: string[]
    advisories: string[]
    rates: Record<string, string | null>
  } | null
}

interface EntryInfo {
  taxBureauUrl: string
  client: { installed: boolean; path: string }
  notes: string[]
}

const STATUS_KEY: Record<PayStatus, 'statusPaid' | 'statusPending' | 'statusFailed'> = {
  paid: 'statusPaid',
  pending: 'statusPending',
  failed: 'statusFailed',
}

function moneyText(v: string | null | undefined): string {
  return Number(v ?? 0).toFixed(2)
}

const emptyProfile = {
  insuredName: '',
  insuredType: 'flexible' as InsuredType,
  insuredIdCard: '',
  insuredPhone: '',
  regionName: '长春市',
  pensionStatus: 'active',
  medicalStatus: 'active',
  pensionBase: '',
  medicalBase: '',
  monthlyPension: '',
  monthlyMedical: '',
  payDay: '15',
  startMonth: '',
  note: '',
}

export default function SocialInsurancePage() {
  const t = useTranslations('socialInsurancePersonal.page')
  const [summary, setSummary] = React.useState<Summary | null>(null)
  const [entry, setEntry] = React.useState<EntryInfo | null>(null)
  const [loading, setLoading] = React.useState(false)
  const [saving, setSaving] = React.useState(false)
  const [autoFilling, setAutoFilling] = React.useState(false)
  const [syncingOfficial, setSyncingOfficial] = React.useState(false)
  const syncingOfficialRef = React.useRef(false)
  const [launching, setLaunching] = React.useState(false)
  const [tab, setTab] = React.useState<'unit' | 'personal'>('unit')
  const [syncingPayments, setSyncingPayments] = React.useState(false)
  const syncingPaymentsRef = React.useRef(false)
  const [form, setForm] = React.useState({ ...emptyProfile })
  const [pay, setPay] = React.useState({
    periodMonth: thisMonth(),
    pensionAmount: '',
    medicalAmount: '',
    status: 'paid' as PayStatus,
    paidAt: today(),
    voucherNo: '',
    note: '',
  })

  const load = React.useCallback(async () => {
    setLoading(true)
    try {
      const [data, entryData] = await Promise.all([
        api<Summary>(`${BASE}/summary`),
        api<EntryInfo>(`${BASE}/entry`).catch(() => null),
      ])
      let nextSummary = data
      const currentProfile = data.profile
      const needsAutoFill =
        !currentProfile ||
        !currentProfile.insuredName?.trim() ||
        !currentProfile.insuredIdCard?.trim() ||
        !currentProfile.insuredPhone?.trim()
      if (needsAutoFill) {
        try {
          // 首次进入或历史档案缺姓名/身份证号/手机号时，自动从账户实名认证信息补齐，不再让人手抄。
          await api(`${BASE}/profile/auto-fill`, {
            method: 'POST',
            body: JSON.stringify({
              insuredType: currentProfile?.insuredType ?? 'flexible',
              regionName: currentProfile?.regionName ?? '长春市',
            }),
          })
          nextSummary = await api<Summary>(`${BASE}/summary`)
        } catch {
          // 账户未实名认证等情况保留下方手工表单兜底。
        }
      }
      setSummary(nextSummary)
      if (entryData) setEntry(entryData)
    } catch (err) {
      toast.error(toFriendlyOr(err, t('loadFailed')))
    } finally {
      setLoading(false)
    }
  }, [t])

  React.useEffect(() => {
    void load()
  }, [load])

  React.useEffect(() => {
    const p = summary?.profile
    if (!p) return
    setForm({
      insuredName: p.insuredName,
      insuredType: p.insuredType,
      insuredIdCard: p.insuredIdCard ?? '',
      insuredPhone: p.insuredPhone ?? '',
      regionName: p.regionName,
      pensionStatus: p.pensionStatus,
      medicalStatus: p.medicalStatus,
      pensionBase: p.pensionBase ?? '',
      medicalBase: p.medicalBase ?? '',
      monthlyPension: p.monthlyPension ?? '',
      monthlyMedical: p.monthlyMedical ?? '',
      payDay: String(p.payDay),
      startMonth: p.startMonth ?? '',
      note: p.note ?? '',
    })
  }, [summary?.profile])

  const autoFillProfile = async () => {
    setAutoFilling(true)
    try {
      await api(`${BASE}/profile/auto-fill`, {
        method: 'POST',
        body: JSON.stringify({
          insuredType: form.insuredType,
          regionName: form.regionName.trim() || '长春市',
        }),
      })
      toast.success(t('autoFillSuccess'))
      await load()
    } catch (err) {
      toast.error(toFriendlyOr(err, t('autoFillFailed')))
    } finally {
      setAutoFilling(false)
    }
  }

  const syncOfficialProfile = React.useCallback(
    async (silent = false) => {
      if (syncingOfficialRef.current) return
      syncingOfficialRef.current = true
      if (!silent) setSyncingOfficial(true)
      try {
        const res = await api<{ applied: string[]; message?: string }>(
          `${BASE}/profile/sync-official`,
          {
            method: 'POST',
            body: JSON.stringify({}),
          },
        )
        if (res.applied?.length) {
          toast.success(t('syncApplied', { items: res.applied.join('、') }))
          await load()
        } else if (!silent) {
          toast.success(res.message || t('syncProfileNoChange'))
        }
      } catch (err) {
        if (!silent) toast.error(toFriendlyOr(err, t('syncProfileFailed')))
      } finally {
        syncingOfficialRef.current = false
        if (!silent) setSyncingOfficial(false)
      }
    },
    [load, t],
  )

  const syncOfficialPayments = React.useCallback(
    async (silent = false) => {
      if (syncingPaymentsRef.current) return
      syncingPaymentsRef.current = true
      if (!silent) setSyncingPayments(true)
      try {
        const res = await api<{
          syncedCount: number
          arrears: ArrearsItem[]
          hasArrears: boolean
          message: string
        }>(`${BASE}/payments/sync-official`, {
          method: 'POST',
          body: JSON.stringify({}),
        })
        if (res.syncedCount > 0) {
          toast.success(res.message || t('syncPaymentsSuccess', { count: res.syncedCount }))
          await load()
        } else if (!silent) {
          toast.success(res.message || t('syncPaymentsDone'))
        }
        if (res.hasArrears) {
          toast.warning(t('syncArrearsWarning', { count: res.arrears.length }))
        }
      } catch (err) {
        if (!silent) toast.error(toFriendlyOr(err, t('syncPaymentsFailed')))
      } finally {
        syncingPaymentsRef.current = false
        if (!silent) setSyncingPayments(false)
      }
    },
    [load, t],
  )

  const handleOfficialSessionLoggedIn = React.useCallback(async () => {
    // 登录官方网厅后自动串行读取:先同步参保档案,再同步缴费与欠费记录,避免同时抢同一个页面
    await syncOfficialProfile(true)
    await syncOfficialPayments(true)
  }, [syncOfficialPayments, syncOfficialProfile])

  const saveProfile = async () => {
    if (!form.insuredName.trim()) {
      toast.error(t('nameRequired'))
      return
    }
    setSaving(true)
    try {
      await api(`${BASE}/profile`, {
        method: 'PUT',
        body: JSON.stringify({
          insuredName: form.insuredName.trim(),
          insuredType: form.insuredType,
          insuredIdCard: form.insuredIdCard.trim() || null,
          insuredPhone: form.insuredPhone.trim() || null,
          regionName: form.regionName.trim(),
          pensionStatus: form.pensionStatus,
          medicalStatus: form.medicalStatus,
          pensionBase: form.pensionBase || null,
          medicalBase: form.medicalBase || null,
          monthlyPension: form.monthlyPension || null,
          monthlyMedical: form.monthlyMedical || null,
          payDay: Number(form.payDay) || 15,
          startMonth: form.startMonth || null,
          note: form.note.trim() || null,
        }),
      })
      toast.success(t('profileSaved'))
      await load()
    } catch (err) {
      toast.error(toFriendlyOr(err, t('saveFailed')))
    } finally {
      setSaving(false)
    }
  }

  const addPayment = async () => {
    if (!summary?.profile) {
      toast.error(t('profileRequired'))
      return
    }
    setSaving(true)
    try {
      await api(`${BASE}/payments`, {
        method: 'POST',
        body: JSON.stringify({
          periodMonth: pay.periodMonth,
          pensionAmount: pay.pensionAmount || undefined,
          medicalAmount: pay.medicalAmount || undefined,
          status: pay.status,
          paidAt: pay.status === 'paid' ? pay.paidAt || today() : null,
          voucherNo: pay.voucherNo.trim() || null,
          note: pay.note.trim() || null,
        }),
      })
      toast.success(t('paymentAdded'))
      setPay((s) => ({ ...s, voucherNo: '', note: '' }))
      await load()
    } catch (err) {
      toast.error(toFriendlyOr(err, t('addFailed')))
    } finally {
      setSaving(false)
    }
  }

  const removePayment = async (id: string) => {
    try {
      await api(`${BASE}/payments/${id}`, { method: 'DELETE' })
      toast.success(t('deleted'))
      await load()
    } catch (err) {
      toast.error(toFriendlyOr(err, t('deleteFailed')))
    }
  }

  const launchClient = async () => {
    setLaunching(true)
    try {
      await api(`${BASE}/launch-client`, { method: 'POST' })
      toast.success(t('clientLaunched'))
    } catch (err) {
      toast.error(toFriendlyOr(err, t('clientLaunchFailed')))
    } finally {
      setLaunching(false)
    }
  }

  const statusLabel = summary
    ? summary.currentMonthStatus === 'no_profile'
      ? t('statusNoProfile')
      : summary.currentMonthStatus === 'paid'
        ? t('statusPaidThisMonth')
        : summary.currentMonthStatus === 'failed'
          ? t('statusFailedThisMonth')
          : t('statusPendingThisMonth')
    : t('statusLoading')

  const paymentColumns: Column<Payment>[] = [
    { key: 'periodMonth', title: t('colMonth'), render: (p) => p.periodMonth },
    {
      key: 'pensionAmount',
      title: t('colPension'),
      render: (p) => `¥ ${moneyText(p.pensionAmount)}`,
    },
    {
      key: 'medicalAmount',
      title: t('colMedical'),
      render: (p) => `¥ ${moneyText(p.medicalAmount)}`,
    },
    { key: 'totalAmount', title: t('colTotal'), render: (p) => `¥ ${moneyText(p.totalAmount)}` },
    {
      key: 'status',
      title: t('colStatus'),
      render: (p) => (
        <Badge
          status={
            p.note?.startsWith('官方欠费：')
              ? t('arrearLabel')
              : p.status in STATUS_KEY
                ? t(STATUS_KEY[p.status])
                : p.status
          }
        />
      ),
    },
    { key: 'paidAt', title: t('colPaidAt'), render: (p) => p.paidAt ?? '—' },
    { key: 'voucherNo', title: t('colVoucherNo'), render: (p) => p.voucherNo || '—' },
    {
      key: 'source',
      title: t('colSource'),
      render: (p) => (p.source === 'portal' ? t('sourcePortal') : t('sourceManual')),
    },
    {
      key: 'actions',
      title: t('colActions'),
      render: (p) => (
        <IconDeleteButton
          className={btnGhost}
          onClick={() => void removePayment(p.id)}
          iconClassName={'h-3.5 w-3.5'}
        >
          {t('delete')}
        </IconDeleteButton>
      ),
    },
  ]

  return (
    <FeaturePageShell title={t('title')} description={t('description')}>
      <HasPermi
        code={PERM}
        fallback={
          <p className="font-[weight:inherit] py-6 text-center text-body text-muted-foreground">
            {t('noPermission')}
          </p>
        }
      >
        <div className="space-y-3">
          <div className="flex gap-1.5">
            <Button
              size="sm"
              variant={tab === 'unit' ? 'default' : 'outline'}
              onClick={() => setTab('unit')}
            >
              {t('tabUnit')}
            </Button>
            <Button
              size="sm"
              variant={tab === 'personal' ? 'default' : 'outline'}
              onClick={() => setTab('personal')}
            >
              {t('tabPersonal')}
            </Button>
          </div>
          {tab === 'unit' ? (
            <UnitWorkbench />
          ) : (
            <>
              <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                <Card
                  title={t('cardMonthStatus')}
                  actions={<ShieldCheck className="h-4 w-4 text-muted-foreground" />}
                >
                  <p className="text-title font-semibold">{statusLabel}</p>
                  <p className="text-label text-muted-foreground">{summary?.currentMonth ?? '—'}</p>
                </Card>
                <Card title={t('cardYearTotal', { year: summary?.year ?? '' })}>
                  <p className="text-title font-semibold">¥ {moneyText(summary?.yearPaid)}</p>
                  <p className="text-label text-muted-foreground">{t('onlyPaidMonths')}</p>
                </Card>
                <Card
                  title={t('cardMissingMonths')}
                  actions={
                    (summary?.missingMonths.length ?? 0) > 0 ? (
                      <AlertTriangle className="h-4 w-4 text-warning" />
                    ) : (
                      <CheckCircle2 className="h-4 w-4 text-success" />
                    )
                  }
                >
                  <p className="text-title font-semibold">
                    {t('missingMonthsCount', { count: summary?.missingMonths.length ?? 0 })}
                  </p>
                  <p className="truncate text-label text-muted-foreground">
                    {summary?.missingMonths.length
                      ? summary.missingMonths.join('、')
                      : t('noMissing')}
                  </p>
                </Card>
                <Card
                  title={t('cardUnitRate')}
                  actions={
                    <Button
                      aria-label={t('refreshUnitRate')}
                      size="icon-sm"
                      variant="ghost"
                      onClick={() => void load()}
                      disabled={loading}
                    >
                      <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
                    </Button>
                  }
                >
                  <p className="text-title font-semibold">
                    {summary?.profile?.insuredType === 'unit'
                      ? summary.unitRate?.ready
                        ? t('rateReady')
                        : summary.unitRate
                          ? t('rateMissing')
                          : t('rateUnconfigured')
                      : t('rateNotApplicable')}
                  </p>
                  <p className="text-label text-muted-foreground">
                    {summary?.profile?.insuredType === 'unit'
                      ? summary.unitRate
                        ? `${summary.unitRate.regionName} ${summary.unitRate.effectiveYear}`
                        : t('rateNotWritten')
                      : t('ratePersonalNote')}
                  </p>
                </Card>
              </div>

              <Card
                title={t('cardEntry')}
                actions={<ExternalLink className="h-4 w-4 text-muted-foreground" />}
              >
                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    size="sm"
                    onClick={() =>
                      window.open(
                        entry?.taxBureauUrl ?? 'https://etax.jilin.chinatax.gov.cn:8443/',
                        '_blank',
                        'noopener,noreferrer',
                      )
                    }
                  >
                    {t('taxBureauButton')}
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={launching || !entry?.client.installed}
                    onClick={() => void launchClient()}
                  >
                    <Monitor className="mr-1 h-3.5 w-3.5" />
                    {launching ? t('launchingClient') : t('clientButton')}
                  </Button>
                </div>
                <p className="mt-2 text-label text-muted-foreground">
                  {entry
                    ? entry.client.installed
                      ? t('clientInstalledNote')
                      : t('clientNotInstalledNote')
                    : t('clientReading')}
                </p>
              </Card>

              {summary?.unitRate && !summary.unitRate.ready && (
                <div className="font-[weight:inherit] rounded-lg bg-warning/10 p-3 text-body">
                  <p className="font-medium text-warning">{t('rateGapTitle')}</p>
                  <ul className="mt-1 list-disc pl-5 text-label text-muted-foreground">
                    {summary.unitRate.issues.map((it) => (
                      <li key={it}>{it}</li>
                    ))}
                  </ul>
                </div>
              )}

              {summary?.arrears?.length ? (
                <div className="rounded-lg bg-warning/10 p-3 text-body">
                  <p className="flex items-center gap-1.5 font-medium text-warning">
                    <AlertTriangle className="h-4 w-4" />
                    {summary.hasMedicalArrears
                      ? t('arrearsWithMedical', { count: summary.arrears.length })
                      : t('arrearsWithoutMedical', { count: summary.arrears.length })}
                  </p>
                  <ul className="mt-1 space-y-1 text-label">
                    {summary.arrears.map((item) => (
                      <li key={`${item.periodMonth}-${item.insurance}`}>
                        <span className="font-medium">
                          {item.periodMonth} {item.label}
                        </span>
                        {item.amount
                          ? t('arrearsItemAmount', { amount: moneyText(String(item.amount)) })
                          : ''}
                        <span className="text-muted-foreground">
                          {t('guidanceText', { guidance: item.guidance })}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}

              <Card
                title={t('profileCard')}
                actions={
                  <div className="flex items-center gap-2">
                    <Button
                      type="button"
                      size="2xs"
                      variant="tertiary"
                      disabled={autoFilling}
                      onClick={() => void autoFillProfile()}
                    >
                      {autoFilling ? t('autoFillLoading') : t('autoFillButton')}
                    </Button>
                    <Button
                      type="button"
                      size="2xs"
                      variant="tertiary"
                      disabled={syncingOfficial}
                      onClick={() => void syncOfficialProfile()}
                    >
                      <RefreshCw
                        className={`mr-1 h-3 w-3 ${syncingOfficial ? 'animate-spin' : ''}`}
                      />
                      {syncingOfficial ? t('syncing') : t('syncProfileButton')}
                    </Button>
                    <Save className="h-4 w-4 text-muted-foreground" />
                  </div>
                }
              >
                <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
                  <label className="text-label">
                    {t('insuredName')}
                    <Input
                      className={`${field} mt-1 w-full h-auto`}
                      value={form.insuredName}
                      onChange={(e) => setForm((s) => ({ ...s, insuredName: e.target.value }))}
                      placeholder={t('namePlaceholder')}
                    />
                  </label>
                  <label className="text-label">
                    {t('insuredType')}
                    <NativeSelect
                      className={`${field} mt-1 w-full`}
                      value={form.insuredType}
                      onChange={(e) =>
                        setForm((s) => ({ ...s, insuredType: e.target.value as InsuredType }))
                      }
                    >
                      <option value="unit">{t('typeUnit')}</option>
                      <option value="flexible">{t('typeFlexible')}</option>
                      <option value="resident">{t('typeResident')}</option>
                    </NativeSelect>
                  </label>
                  <label className="text-label">
                    {t('idCard')}
                    <Input
                      className={`${field} mt-1 w-full h-auto`}
                      value={form.insuredIdCard}
                      onChange={(e) => setForm((s) => ({ ...s, insuredIdCard: e.target.value }))}
                      placeholder={t('idCardPlaceholder')}
                    />
                  </label>
                  <label className="text-label">
                    {t('phone')}
                    <Input
                      className={`${field} mt-1 w-full h-auto`}
                      value={form.insuredPhone}
                      onChange={(e) => setForm((s) => ({ ...s, insuredPhone: e.target.value }))}
                      placeholder={t('phonePlaceholder')}
                    />
                  </label>
                  <label className="text-label">
                    {t('region')}
                    <Input
                      className={`${field} mt-1 w-full h-auto`}
                      value={form.regionName}
                      onChange={(e) => setForm((s) => ({ ...s, regionName: e.target.value }))}
                      placeholder={t('regionPlaceholder')}
                    />
                  </label>
                  <label className="text-label">
                    {t('payDay')}
                    <Input
                      type="number"
                      min={1}
                      max={31}
                      className={`${field} mt-1 w-full h-auto`}
                      value={form.payDay}
                      onChange={(e) => setForm((s) => ({ ...s, payDay: e.target.value }))}
                    />
                  </label>
                  <label className="text-label">
                    {t('pensionStatus')}
                    <NativeSelect
                      className={`${field} mt-1 w-full`}
                      value={form.pensionStatus}
                      onChange={(e) => setForm((s) => ({ ...s, pensionStatus: e.target.value }))}
                    >
                      <option value="active">{t('statusActive')}</option>
                      <option value="suspended">{t('statusSuspended')}</option>
                      <option value="none">{t('statusNone')}</option>
                    </NativeSelect>
                  </label>
                  <label className="text-label">
                    {t('medicalStatus')}
                    <NativeSelect
                      className={`${field} mt-1 w-full`}
                      value={form.medicalStatus}
                      onChange={(e) => setForm((s) => ({ ...s, medicalStatus: e.target.value }))}
                    >
                      <option value="active">{t('statusActive')}</option>
                      <option value="suspended">{t('statusSuspended')}</option>
                      <option value="none">{t('statusNone')}</option>
                    </NativeSelect>
                  </label>
                  <label className="text-label">
                    {t('pensionBase')}
                    <Input
                      className={`${field} mt-1 w-full h-auto`}
                      value={form.pensionBase}
                      onChange={(e) => setForm((s) => ({ ...s, pensionBase: e.target.value }))}
                      placeholder={t('optional')}
                    />
                  </label>
                  <label className="text-label">
                    {t('medicalBase')}
                    <Input
                      className={`${field} mt-1 w-full h-auto`}
                      value={form.medicalBase}
                      onChange={(e) => setForm((s) => ({ ...s, medicalBase: e.target.value }))}
                      placeholder={t('optional')}
                    />
                  </label>
                  <label className="text-label">
                    {t('monthlyPension')}
                    <Input
                      className={`${field} mt-1 w-full h-auto`}
                      value={form.monthlyPension}
                      onChange={(e) => setForm((s) => ({ ...s, monthlyPension: e.target.value }))}
                      placeholder={t('actualAmount')}
                    />
                  </label>
                  <label className="text-label">
                    {t('monthlyMedical')}
                    <Input
                      className={`${field} mt-1 w-full h-auto`}
                      value={form.monthlyMedical}
                      onChange={(e) => setForm((s) => ({ ...s, monthlyMedical: e.target.value }))}
                      placeholder={t('actualAmount')}
                    />
                  </label>
                  <label className="text-label">
                    {t('startMonth')}
                    <Input
                      type="month"
                      className={`${field} mt-1 w-full h-auto`}
                      value={form.startMonth}
                      onChange={(e) => setForm((s) => ({ ...s, startMonth: e.target.value }))}
                    />
                  </label>
                  <label className="text-label">
                    {t('note')}
                    <Input
                      className={`${field} mt-1 w-full h-auto`}
                      value={form.note}
                      onChange={(e) => setForm((s) => ({ ...s, note: e.target.value }))}
                      placeholder={t('optional')}
                    />
                  </label>
                </div>
                <div className="mt-3 flex justify-end">
                  <Button onClick={() => void saveProfile()} disabled={saving}>
                    <Save className="mr-1 h-4 w-4" />
                    {t('saveProfile')}
                  </Button>
                </div>
              </Card>

              <PersonalOfficialPanel
                profile={summary?.profile ?? null}
                period={summary?.currentMonth ?? thisMonth()}
                onChanged={load}
                onOfficialSessionLoggedIn={handleOfficialSessionLoggedIn}
              />

              <Card
                title={t('paymentsCard')}
                actions={
                  <div className="flex items-center gap-2">
                    <Button
                      type="button"
                      size="2xs"
                      variant="tertiary"
                      disabled={syncingPayments || !summary?.profile}
                      onClick={() => void syncOfficialPayments()}
                    >
                      <RefreshCw
                        className={`mr-1 h-3 w-3 ${syncingPayments ? 'animate-spin' : ''}`}
                      />
                      {syncingPayments ? t('syncing') : t('syncPaymentsButton')}
                    </Button>
                    <Plus className="h-4 w-4 text-muted-foreground" />
                  </div>
                }
              >
                <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-6">
                  <label className="text-label">
                    {t('colMonth')}
                    <Input
                      type="month"
                      className={`${field} mt-1 w-full h-auto`}
                      value={pay.periodMonth}
                      onChange={(e) => setPay((s) => ({ ...s, periodMonth: e.target.value }))}
                    />
                  </label>
                  <label className="text-label">
                    {t('payPensionAmount')}
                    <Input
                      className={`${field} mt-1 w-full h-auto`}
                      value={pay.pensionAmount}
                      onChange={(e) => setPay((s) => ({ ...s, pensionAmount: e.target.value }))}
                      placeholder={t('leaveBlankUseProfile')}
                    />
                  </label>
                  <label className="text-label">
                    {t('payMedicalAmount')}
                    <Input
                      className={`${field} mt-1 w-full h-auto`}
                      value={pay.medicalAmount}
                      onChange={(e) => setPay((s) => ({ ...s, medicalAmount: e.target.value }))}
                      placeholder={t('leaveBlankUseProfile')}
                    />
                  </label>
                  <label className="text-label">
                    {t('colStatus')}
                    <NativeSelect
                      className={`${field} mt-1 w-full`}
                      value={pay.status}
                      onChange={(e) =>
                        setPay((s) => ({ ...s, status: e.target.value as PayStatus }))
                      }
                    >
                      <option value="paid">{t('statusPaid')}</option>
                      <option value="pending">{t('statusPending')}</option>
                      <option value="failed">{t('statusFailed')}</option>
                    </NativeSelect>
                  </label>
                  <label className="text-label">
                    {t('payDate')}
                    <Input
                      type="date"
                      className={`${field} mt-1 w-full h-auto`}
                      value={pay.paidAt}
                      onChange={(e) => setPay((s) => ({ ...s, paidAt: e.target.value }))}
                    />
                  </label>
                  <label className="text-label">
                    {t('colVoucherNo')}
                    <Input
                      className={`${field} mt-1 w-full h-auto`}
                      value={pay.voucherNo}
                      onChange={(e) => setPay((s) => ({ ...s, voucherNo: e.target.value }))}
                      placeholder={t('optional')}
                    />
                  </label>
                </div>
                <div className="mt-3 flex justify-end">
                  <Button onClick={() => void addPayment()} disabled={saving}>
                    <Plus className="mr-1 h-4 w-4" />
                    {t('postPayment')}
                  </Button>
                </div>

                <div className="mt-4">
                  <DataTable<Payment>
                    columns={paymentColumns}
                    data={summary?.payments ?? []}
                    rowKey={(p) => p.id}
                    emptyState={t('paymentsEmpty')}
                  />
                </div>
              </Card>

              <p className="text-label text-muted-foreground">{t('footer')}</p>
            </>
          )}
        </div>
      </HasPermi>
    </FeaturePageShell>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
