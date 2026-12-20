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

import * as React from 'react'
import { toast } from 'sonner'
import {
  AlertTriangle,
  CheckCircle2,
  ExternalLink,
  Monitor,
  Plus,
  RefreshCw,
  Save,
  ShieldCheck,
} from 'lucide-react'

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

const STATUS_LABEL: Record<PayStatus, string> = {
  paid: '已缴',
  pending: '待缴',
  failed: '失败',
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
      toast.error(err instanceof Error ? err.message : '社保医保数据加载失败')
    } finally {
      setLoading(false)
    }
  }, [])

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
      toast.success('已从实名认证信息自动获取参保人姓名、身份证号和手机号')
      await load()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : '自动获取失败')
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
          toast.success(`已从官方网厅自动同步：${res.applied.join('、')}`)
          await load()
        } else if (!silent) {
          toast.success(res.message || '官方网厅已核对，当前没有需要更新的参保信息')
        }
      } catch (err) {
        if (!silent) toast.error(err instanceof Error ? err.message : '同步官方参保信息失败')
      } finally {
        syncingOfficialRef.current = false
        if (!silent) setSyncingOfficial(false)
      }
    },
    [load],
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
          toast.success(res.message || `已从官方网厅自动同步 ${res.syncedCount} 个月缴费记录`)
          await load()
        } else if (!silent) {
          toast.success(res.message || '官方缴费记录已同步')
        }
        if (res.hasArrears) {
          toast.warning(`官方记录显示有 ${res.arrears.length} 个月欠费，请查看清欠提示`)
        }
      } catch (err) {
        if (!silent) toast.error(err instanceof Error ? err.message : '同步官方缴费记录失败')
      } finally {
        syncingPaymentsRef.current = false
        if (!silent) setSyncingPayments(false)
      }
    },
    [load],
  )

  const handleOfficialSessionLoggedIn = React.useCallback(async () => {
    // 登录官方网厅后自动串行读取:先同步参保档案,再同步缴费与欠费记录,避免同时抢同一个页面
    await syncOfficialProfile(true)
    await syncOfficialPayments(true)
  }, [syncOfficialPayments, syncOfficialProfile])

  const saveProfile = async () => {
    if (!form.insuredName.trim()) {
      toast.error('请填写参保人姓名')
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
      toast.success('参保信息已保存')
      await load()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : '保存失败')
    } finally {
      setSaving(false)
    }
  }

  const addPayment = async () => {
    if (!summary?.profile) {
      toast.error('请先保存参保信息')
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
      toast.success('缴费记录已落账')
      setPay((s) => ({ ...s, voucherNo: '', note: '' }))
      await load()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : '落账失败')
    } finally {
      setSaving(false)
    }
  }

  const removePayment = async (id: string) => {
    try {
      await api(`${BASE}/payments/${id}`, { method: 'DELETE' })
      toast.success('已删除')
      await load()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : '删除失败')
    }
  }

  const launchClient = async () => {
    setLaunching(true)
    try {
      await api(`${BASE}/launch-client`, { method: 'POST' })
      toast.success('社保费管理客户端已启动')
    } catch (err) {
      toast.error(err instanceof Error ? err.message : '客户端启动失败')
    } finally {
      setLaunching(false)
    }
  }

  const statusLabel = summary
    ? summary.currentMonthStatus === 'no_profile'
      ? '未建档'
      : summary.currentMonthStatus === 'paid'
        ? '本月已缴'
        : summary.currentMonthStatus === 'failed'
          ? '本月失败'
          : '本月待缴'
    : '加载中'

  const paymentColumns: Column<Payment>[] = [
    { key: 'periodMonth', title: '月份', render: (p) => p.periodMonth },
    { key: 'pensionAmount', title: '养老', render: (p) => `¥ ${moneyText(p.pensionAmount)}` },
    { key: 'medicalAmount', title: '医疗', render: (p) => `¥ ${moneyText(p.medicalAmount)}` },
    { key: 'totalAmount', title: '合计', render: (p) => `¥ ${moneyText(p.totalAmount)}` },
    {
      key: 'status',
      title: '状态',
      render: (p) => (
        <Badge
          status={p.note?.startsWith('官方欠费：') ? '欠费' : (STATUS_LABEL[p.status] ?? p.status)}
        />
      ),
    },
    { key: 'paidAt', title: '缴费日', render: (p) => p.paidAt ?? '—' },
    { key: 'voucherNo', title: '凭证号', render: (p) => p.voucherNo || '—' },
    {
      key: 'source',
      title: '来源',
      render: (p) => (p.source === 'portal' ? '官方网厅' : '手工记账'),
    },
    {
      key: 'actions',
      title: '操作',
      render: (p) => (
        <IconDeleteButton
          className={btnGhost}
          onClick={() => void removePayment(p.id)}
          iconClassName={'h-3.5 w-3.5'}
        >
          删除
        </IconDeleteButton>
      ),
    },
  ]

  return (
    <FeaturePageShell
      title="社保医保"
      description="参保档案、每月实缴、断缴提醒、单位费率就绪度和官方停保代办；申报缴款仍走电子税务局，不代缴。"
    >
      <HasPermi
        code={PERM}
        fallback={
          <p className="font-[weight:inherit] py-6 text-center text-body text-muted-foreground">
            没有社保医保查看权限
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
              单位业务台
            </Button>
            <Button
              size="sm"
              variant={tab === 'personal' ? 'default' : 'outline'}
              onClick={() => setTab('personal')}
            >
              个人台账
            </Button>
          </div>
          {tab === 'unit' ? (
            <UnitWorkbench />
          ) : (
            <>
              <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                <Card
                  title="本月状态"
                  actions={<ShieldCheck className="h-4 w-4 text-muted-foreground" />}
                >
                  <p className="text-title font-semibold">{statusLabel}</p>
                  <p className="text-label text-muted-foreground">{summary?.currentMonth ?? '—'}</p>
                </Card>
                <Card title={`${summary?.year ?? ''} 年累计`}>
                  <p className="text-title font-semibold">¥ {moneyText(summary?.yearPaid)}</p>
                  <p className="text-label text-muted-foreground">只统计已缴月份</p>
                </Card>
                <Card
                  title="缺缴月份"
                  actions={
                    (summary?.missingMonths.length ?? 0) > 0 ? (
                      <AlertTriangle className="h-4 w-4 text-warning" />
                    ) : (
                      <CheckCircle2 className="h-4 w-4 text-success" />
                    )
                  }
                >
                  <p className="text-title font-semibold">
                    {summary?.missingMonths.length ?? 0} 个月
                  </p>
                  <p className="truncate text-label text-muted-foreground">
                    {summary?.missingMonths.length ? summary.missingMonths.join('、') : '没有断缴'}
                  </p>
                </Card>
                <Card
                  title="单位费率"
                  actions={
                    <Button
                      aria-label="刷新单位费率"
                      size="sm"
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
                        ? '已就绪'
                        : summary.unitRate
                          ? '缺项'
                          : '未配置'
                      : '不适用'}
                  </p>
                  <p className="text-label text-muted-foreground">
                    {summary?.profile?.insuredType === 'unit'
                      ? summary.unitRate
                        ? `${summary.unitRate.regionName} ${summary.unitRate.effectiveYear}`
                        : '长春当年费率尚未写入'
                      : '灵活就业/居民按个人台账记'}
                  </p>
                </Card>
              </div>

              <Card
                title="申报入口"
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
                    电子税务局（社保业务）
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={launching || !entry?.client.installed}
                    onClick={() => void launchClient()}
                  >
                    <Monitor className="mr-1 h-3.5 w-3.5" />
                    {launching ? '启动中…' : '社保费管理客户端'}
                  </Button>
                </div>
                <p className="mt-2 text-label text-muted-foreground">
                  {entry
                    ? entry.client.installed
                      ? '本机已安装客户端；首次使用地区必须选“吉林省”，选错不可修改。'
                      : '本机未安装客户端；申报以电子税务局为准。'
                    : '正在读取本机客户端状态…'}
                </p>
              </Card>

              {summary?.unitRate && !summary.unitRate.ready && (
                <div className="font-[weight:inherit] rounded-lg bg-warning/10 p-3 text-body">
                  <p className="font-medium text-warning">单位费率缺口</p>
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
                      ? `官方记录显示有 ${summary.arrears.length} 个月欠费（含医保欠费）`
                      : `官方记录显示有 ${summary.arrears.length} 个月欠费`}
                  </p>
                  <ul className="mt-1 space-y-1 text-label">
                    {summary.arrears.map((item) => (
                      <li key={`${item.periodMonth}-${item.insurance}`}>
                        <span className="font-medium">
                          {item.periodMonth} {item.label}
                        </span>
                        {item.amount ? `，欠费 ${moneyText(String(item.amount))} 元` : ''}
                        <span className="text-muted-foreground">：{item.guidance}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}

              <Card
                title="参保档案"
                actions={
                  <div className="flex items-center gap-2">
                    <Button
                      type="button"
                      size="2xs"
                      variant="tertiary"
                      disabled={autoFilling}
                      onClick={() => void autoFillProfile()}
                    >
                      {autoFilling ? '获取中…' : '自动获取实名信息'}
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
                      {syncingOfficial ? '同步中…' : '同步官方参保信息'}
                    </Button>
                    <Save className="h-4 w-4 text-muted-foreground" />
                  </div>
                }
              >
                <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
                  <label className="text-label">
                    参保人
                    <Input
                      className={`${field} mt-1 w-full h-auto`}
                      value={form.insuredName}
                      onChange={(e) => setForm((s) => ({ ...s, insuredName: e.target.value }))}
                      placeholder="姓名"
                    />
                  </label>
                  <label className="text-label">
                    参保类型
                    <NativeSelect
                      className={`${field} mt-1 w-full`}
                      value={form.insuredType}
                      onChange={(e) =>
                        setForm((s) => ({ ...s, insuredType: e.target.value as InsuredType }))
                      }
                    >
                      <option value="unit">单位职工</option>
                      <option value="flexible">灵活就业</option>
                      <option value="resident">城乡居民</option>
                    </NativeSelect>
                  </label>
                  <label className="text-label">
                    身份证号
                    <Input
                      className={`${field} mt-1 w-full h-auto`}
                      value={form.insuredIdCard}
                      onChange={(e) => setForm((s) => ({ ...s, insuredIdCard: e.target.value }))}
                      placeholder="官方停保必需，如 2201**********"
                    />
                  </label>
                  <label className="text-label">
                    手机号
                    <Input
                      className={`${field} mt-1 w-full h-auto`}
                      value={form.insuredPhone}
                      onChange={(e) => setForm((s) => ({ ...s, insuredPhone: e.target.value }))}
                      placeholder="选填，官方网厅预留手机号"
                    />
                  </label>
                  <label className="text-label">
                    参保地
                    <Input
                      className={`${field} mt-1 w-full h-auto`}
                      value={form.regionName}
                      onChange={(e) => setForm((s) => ({ ...s, regionName: e.target.value }))}
                      placeholder="长春市"
                    />
                  </label>
                  <label className="text-label">
                    每月缴费日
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
                    养老状态
                    <NativeSelect
                      className={`${field} mt-1 w-full`}
                      value={form.pensionStatus}
                      onChange={(e) => setForm((s) => ({ ...s, pensionStatus: e.target.value }))}
                    >
                      <option value="active">在缴</option>
                      <option value="suspended">暂停</option>
                      <option value="none">未参</option>
                    </NativeSelect>
                  </label>
                  <label className="text-label">
                    医疗状态
                    <NativeSelect
                      className={`${field} mt-1 w-full`}
                      value={form.medicalStatus}
                      onChange={(e) => setForm((s) => ({ ...s, medicalStatus: e.target.value }))}
                    >
                      <option value="active">在缴</option>
                      <option value="suspended">暂停</option>
                      <option value="none">未参</option>
                    </NativeSelect>
                  </label>
                  <label className="text-label">
                    养老基数
                    <Input
                      className={`${field} mt-1 w-full h-auto`}
                      value={form.pensionBase}
                      onChange={(e) => setForm((s) => ({ ...s, pensionBase: e.target.value }))}
                      placeholder="选填"
                    />
                  </label>
                  <label className="text-label">
                    医疗基数
                    <Input
                      className={`${field} mt-1 w-full h-auto`}
                      value={form.medicalBase}
                      onChange={(e) => setForm((s) => ({ ...s, medicalBase: e.target.value }))}
                      placeholder="选填"
                    />
                  </label>
                  <label className="text-label">
                    每月养老
                    <Input
                      className={`${field} mt-1 w-full h-auto`}
                      value={form.monthlyPension}
                      onChange={(e) => setForm((s) => ({ ...s, monthlyPension: e.target.value }))}
                      placeholder="实缴金额"
                    />
                  </label>
                  <label className="text-label">
                    每月医疗
                    <Input
                      className={`${field} mt-1 w-full h-auto`}
                      value={form.monthlyMedical}
                      onChange={(e) => setForm((s) => ({ ...s, monthlyMedical: e.target.value }))}
                      placeholder="实缴金额"
                    />
                  </label>
                  <label className="text-label">
                    起缴月份
                    <Input
                      type="month"
                      className={`${field} mt-1 w-full h-auto`}
                      value={form.startMonth}
                      onChange={(e) => setForm((s) => ({ ...s, startMonth: e.target.value }))}
                    />
                  </label>
                  <label className="text-label">
                    备注
                    <Input
                      className={`${field} mt-1 w-full h-auto`}
                      value={form.note}
                      onChange={(e) => setForm((s) => ({ ...s, note: e.target.value }))}
                      placeholder="选填"
                    />
                  </label>
                </div>
                <div className="mt-3 flex justify-end">
                  <Button onClick={() => void saveProfile()} disabled={saving}>
                    <Save className="mr-1 h-4 w-4" />
                    保存参保信息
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
                title="每月缴费台账"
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
                      {syncingPayments ? '同步中…' : '自动同步缴费记录'}
                    </Button>
                    <Plus className="h-4 w-4 text-muted-foreground" />
                  </div>
                }
              >
                <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-6">
                  <label className="text-label">
                    月份
                    <Input
                      type="month"
                      className={`${field} mt-1 w-full h-auto`}
                      value={pay.periodMonth}
                      onChange={(e) => setPay((s) => ({ ...s, periodMonth: e.target.value }))}
                    />
                  </label>
                  <label className="text-label">
                    养老金额
                    <Input
                      className={`${field} mt-1 w-full h-auto`}
                      value={pay.pensionAmount}
                      onChange={(e) => setPay((s) => ({ ...s, pensionAmount: e.target.value }))}
                      placeholder="留空取档案"
                    />
                  </label>
                  <label className="text-label">
                    医疗金额
                    <Input
                      className={`${field} mt-1 w-full h-auto`}
                      value={pay.medicalAmount}
                      onChange={(e) => setPay((s) => ({ ...s, medicalAmount: e.target.value }))}
                      placeholder="留空取档案"
                    />
                  </label>
                  <label className="text-label">
                    状态
                    <NativeSelect
                      className={`${field} mt-1 w-full`}
                      value={pay.status}
                      onChange={(e) =>
                        setPay((s) => ({ ...s, status: e.target.value as PayStatus }))
                      }
                    >
                      <option value="paid">已缴</option>
                      <option value="pending">待缴</option>
                      <option value="failed">失败</option>
                    </NativeSelect>
                  </label>
                  <label className="text-label">
                    缴费日期
                    <Input
                      type="date"
                      className={`${field} mt-1 w-full h-auto`}
                      value={pay.paidAt}
                      onChange={(e) => setPay((s) => ({ ...s, paidAt: e.target.value }))}
                    />
                  </label>
                  <label className="text-label">
                    凭证号
                    <Input
                      className={`${field} mt-1 w-full h-auto`}
                      value={pay.voucherNo}
                      onChange={(e) => setPay((s) => ({ ...s, voucherNo: e.target.value }))}
                      placeholder="选填"
                    />
                  </label>
                </div>
                <div className="mt-3 flex justify-end">
                  <Button onClick={() => void addPayment()} disabled={saving}>
                    <Plus className="mr-1 h-4 w-4" />
                    落账
                  </Button>
                </div>

                <div className="mt-4">
                  <DataTable<Payment>
                    columns={paymentColumns}
                    data={summary?.payments ?? []}
                    rowKey={(p) => p.id}
                    emptyState="还没有缴费记录，先保存参保档案，再把最近一个月落账。"
                  />
                </div>
              </Card>

              <p className="text-label text-muted-foreground">
                说明：本页做台账、提醒与官方停保代办。申报、缴费仍走吉林省电子税务局「地方特色 -
                社保费」或吉林税务社保缴费入口；凭证号以官方回执为准。个人参保选择「灵活就业」或「城乡居民」并补全身份证号后，可在「官方停保代办」按官方个人网厅流程办理养老/医保停保；单位职工请到「单位业务台」办理。
              </p>
            </>
          )}
        </div>
      </HasPermi>
    </FeaturePageShell>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
