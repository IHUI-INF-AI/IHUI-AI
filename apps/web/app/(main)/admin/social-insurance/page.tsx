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
  Copy,
  ExternalLink,
  FileCheck2,
  Monitor,
  Plus,
  RefreshCw,
  Save,
  ShieldCheck,
  Trash2,
} from 'lucide-react'

import { HasPermi } from '@/components/auth/HasPermi'
import { FeaturePageShell } from '@/components/layout'
import { Button } from '@ihui/ui-react'
import { apiOrThrow as api } from '@/lib/api'
import { Badge, Card, Empty, btnGhost, field, td, th } from '../hr-lifecycle/ui'

const BASE = '/api/social-insurance'
const PERM = 'hr:payroll:manage'

type InsuredType = 'unit' | 'flexible' | 'resident'
type PayStatus = 'paid' | 'pending' | 'failed'

interface Profile {
  id: string
  insuredName: string
  insuredType: InsuredType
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

interface Summary {
  profile: Profile | null
  currentMonth: string
  currentPayment: Payment | null
  currentMonthStatus: string
  year: string
  yearPaid: string
  expectedMonths: string[]
  missingMonths: string[]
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
  client: { installed: boolean; path: string; launchable: boolean; reason: string | null }
  notes: string[]
}

interface DeclarationItem {
  key: string
  label: string
  base: string
  employerRate: string | null
  personalRate: string | null
  employerAmount: string
  personalAmount: string
}

interface DeclarationDraft {
  month: string
  insuredType: InsuredType | null
  ready: boolean
  blockers: string[]
  items: DeclarationItem[]
  totals: { employer: string; personal: string; total: string }
  payment: Payment | null
}

const STATUS_LABEL: Record<PayStatus, string> = {
  paid: '已缴',
  pending: '待缴',
  failed: '失败',
}

function thisMonth(): string {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
}

function today(): string {
  return new Date().toISOString().slice(0, 10)
}

function moneyText(v: string | null | undefined): string {
  return Number(v ?? 0).toFixed(2)
}

function rateText(v: string | null): string {
  if (v === null) return '—'
  const n = Number(v)
  return Number.isFinite(n) ? `${(n * 100).toFixed(2)}%` : '—'
}

const emptyProfile = {
  insuredName: '',
  insuredType: 'flexible' as InsuredType,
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
  const [launching, setLaunching] = React.useState(false)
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
  const [draftMonth, setDraftMonth] = React.useState(thisMonth())
  const [draft, setDraft] = React.useState<DeclarationDraft | null>(null)
  const [draftLoading, setDraftLoading] = React.useState(false)
  const [receipt, setReceipt] = React.useState({
    receiptNo: '',
    declaredAt: today(),
    totalAmount: '',
    status: 'pending' as 'pending' | 'paid',
    note: '',
  })

  const loadDraft = React.useCallback(async (month: string) => {
    setDraftLoading(true)
    try {
      const data = await api<DeclarationDraft>(
        `${BASE}/declaration-draft?month=${encodeURIComponent(month)}`,
      )
      setDraft(data)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : '申报数据生成失败')
    } finally {
      setDraftLoading(false)
    }
  }, [])

  const load = React.useCallback(async () => {
    setLoading(true)
    try {
      const [data, entryData] = await Promise.all([
        api<Summary>(`${BASE}/summary`),
        api<EntryInfo>(`${BASE}/entry`).catch(() => null),
      ])
      setSummary(data)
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
    if (!summary?.profile) return
    void loadDraft(draftMonth)
  }, [summary?.profile, draftMonth, loadDraft])

  React.useEffect(() => {
    const total = draft?.totals.total
    if (!total || total === '0.00' || !draft?.month) return
    setReceipt((s) => ({ ...s, totalAmount: total }))
  }, [draft?.month, draft?.totals.total])

  React.useEffect(() => {
    const p = summary?.profile
    if (!p) return
    setForm({
      insuredName: p.insuredName,
      insuredType: p.insuredType,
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

  const openTaxBureau = () => {
    window.open(
      entry?.taxBureauUrl ?? 'https://etax.chinatax.gov.cn/',
      '_blank',
      'noopener,noreferrer',
    )
  }

  const copyDraft = async () => {
    if (!draft) return
    const lines = [`社保申报数据 ${draft.month}`]
    for (const it of draft.items) {
      lines.push(
        `${it.label}：基数 ${it.base}，单位 ${it.employerAmount}，个人 ${it.personalAmount}，小计 ${(
          Number(it.employerAmount) + Number(it.personalAmount)
        ).toFixed(2)}`,
      )
    }
    lines.push(`合计：单位 ${draft.totals.employer}，个人 ${draft.totals.personal}，总计 ${draft.totals.total}`)
    try {
      await navigator.clipboard.writeText(lines.join('\n'))
      toast.success('申报数据已复制，可直接粘贴到申报备注或核对')
    } catch {
      toast.error('复制失败，请手动选择表格内容')
    }
  }

  const copyDraftTable = async () => {
    if (!draft) return
    const header = ['险种', '缴费基数', '单位费率', '个人费率', '单位金额', '个人金额', '小计']
    const rows = draft.items.map((it) => [
      it.label,
      it.base,
      rateText(it.employerRate),
      rateText(it.personalRate),
      it.employerAmount,
      it.personalAmount,
      (Number(it.employerAmount) + Number(it.personalAmount)).toFixed(2),
    ])
    try {
      await navigator.clipboard.writeText([header, ...rows].map((r) => r.join('\t')).join('\n'))
      toast.success('表格已复制，可直接粘贴到 Excel')
    } catch {
      toast.error('复制失败，请手动选择表格内容')
    }
  }

  const submitReceipt = async () => {
    if (!draft) return
    if (!receipt.receiptNo.trim()) {
      toast.error('请填写电子税务局返回的申报回执编号')
      return
    }
    const sumOf = (key: string) => {
      const item = draft.items.find((it) => it.key === key)
      if (!item) return undefined
      return (Number(item.employerAmount) + Number(item.personalAmount)).toFixed(2)
    }
    setSaving(true)
    try {
      await api(`${BASE}/declaration-receipt`, {
        method: 'POST',
        body: JSON.stringify({
          month: draft.month,
          receiptNo: receipt.receiptNo.trim(),
          declaredAt: receipt.declaredAt || undefined,
          pensionAmount: sumOf('pension'),
          medicalAmount: sumOf('medical'),
          totalAmount: receipt.totalAmount || draft.totals.total,
          status: receipt.status,
          note: receipt.note.trim() || null,
        }),
      })
      toast.success('回执已登记，本月台账已更新')
      setReceipt((s) => ({ ...s, receiptNo: '', note: '' }))
      await load()
      await loadDraft(draft.month)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : '回执登记失败')
    } finally {
      setSaving(false)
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

  return (
    <FeaturePageShell
      title="社保医保"
      description="参保档案、每月实缴、断缴提醒和单位费率就绪度；申报缴款仍走电子税务局，不代缴。"
    >
      <HasPermi
        code={PERM}
        fallback={
          <p className="py-6 text-center text-sm text-muted-foreground">没有社保医保查看权限</p>
        }
      >
        <div className="space-y-3">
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
              <p className="text-title font-semibold">{summary?.missingMonths.length ?? 0} 个月</p>
              <p className="truncate text-label text-muted-foreground">
                {summary?.missingMonths.length ? summary.missingMonths.join('、') : '没有断缴'}
              </p>
            </Card>
            <Card
              title="单位费率"
              actions={
                <Button size="sm" variant="ghost" onClick={() => void load()} disabled={loading}>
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
                    entry?.taxBureauUrl ?? 'https://etax.chinatax.gov.cn/',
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
                disabled={launching || !entry?.client.launchable}
                onClick={() => void launchClient()}
              >
                <Monitor className="mr-1 h-3.5 w-3.5" />
                {launching
                  ? '启动中…'
                  : entry?.client.launchable
                    ? '社保费管理客户端'
                    : '客户端不可用'}
              </Button>
            </div>
            <p className="mt-2 text-label text-muted-foreground">
              {entry
                ? (entry.client.reason ??
                  '本机已安装客户端；首次使用地区必须选“吉林省”，选错不可修改。')
                : '正在读取本机客户端状态…'}
            </p>
          </Card>

          <Card
            title="本月申报助手"
            actions={
              <Button
                size="sm"
                variant="ghost"
                onClick={() => void loadDraft(draftMonth)}
                disabled={draftLoading}
              >
                <RefreshCw className={`h-3.5 w-3.5 ${draftLoading ? 'animate-spin' : ''}`} />
              </Button>
            }
          >
            <div className="flex flex-wrap items-end gap-3">
              <label className="text-label">
                申报月份
                <input
                  type="month"
                  className={`${field} mt-1`}
                  value={draftMonth}
                  onChange={(e) => setDraftMonth(e.target.value)}
                />
              </label>
              <p className="pb-1 text-label text-muted-foreground">
                {draftLoading
                  ? '正在按档案和费率计算…'
                  : draft?.ready
                    ? '数据已就绪，去电子税务局核对后提交'
                    : '资料未齐，先补参保档案或费率'}
              </p>
              {draft?.payment && <Badge status={STATUS_LABEL[draft.payment.status]} />}
            </div>

            {draft?.blockers.length ? (
              <div className="mt-3 rounded-lg border border-warning/30 bg-warning/10 p-3">
                <p className="text-sm font-medium text-warning">申报前还需处理</p>
                <ul className="mt-1 list-disc pl-5 text-label text-muted-foreground">
                  {draft.blockers.map((it) => (
                    <li key={it}>{it}</li>
                  ))}
                </ul>
              </div>
            ) : null}

            {draft?.items.length ? (
              <>
                <div className="mt-3 overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr>
                        <th className={th}>险种</th>
                        <th className={th}>缴费基数</th>
                        <th className={th}>单位费率</th>
                        <th className={th}>个人费率</th>
                        <th className={th}>单位金额</th>
                        <th className={th}>个人金额</th>
                        <th className={th}>小计</th>
                      </tr>
                    </thead>
                    <tbody>
                      {draft.items.map((it) => (
                        <tr key={it.key} className="border-t border-stroke-subtle">
                          <td className={td}>{it.label}</td>
                          <td className={td}>{it.base === '—' ? '—' : `¥ ${it.base}`}</td>
                          <td className={td}>{rateText(it.employerRate)}</td>
                          <td className={td}>{rateText(it.personalRate)}</td>
                          <td className={td}>¥ {it.employerAmount}</td>
                          <td className={td}>¥ {it.personalAmount}</td>
                          <td className={td}>
                            ¥{' '}
                            {(Number(it.employerAmount) + Number(it.personalAmount)).toFixed(2)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <div className="mt-2 flex flex-wrap gap-x-6 gap-y-1 text-sm">
                  <span>
                    单位合计 <b>¥ {draft.totals.employer}</b>
                  </span>
                  <span>
                    个人合计 <b>¥ {draft.totals.personal}</b>
                  </span>
                  <span>
                    总计 <b>¥ {draft.totals.total}</b>
                  </span>
                </div>
              </>
            ) : (
              <p className="mt-3 text-sm text-muted-foreground">
                还没有可申报数据；保存参保档案并补齐基数后会自动生成。
              </p>
            )}

            <div className="mt-3 flex flex-wrap gap-2">
              <Button
                size="sm"
                variant="outline"
                onClick={() => void copyDraft()}
                disabled={!draft?.items.length}
              >
                <Copy className="mr-1 h-3.5 w-3.5" />
                复制文字
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={() => void copyDraftTable()}
                disabled={!draft?.items.length}
              >
                <Copy className="mr-1 h-3.5 w-3.5" />
                复制表格
              </Button>
              <Button size="sm" onClick={openTaxBureau}>
                <ExternalLink className="mr-1 h-3.5 w-3.5" />
                打开电子税务局
              </Button>
            </div>

            <div className="mt-4 rounded-lg border border-stroke-subtle p-3">
              <p className="flex items-center gap-1 text-sm font-medium">
                <FileCheck2 className="h-4 w-4 text-muted-foreground" />
                登记官方回执
              </p>
              <p className="mt-1 text-label text-muted-foreground">
                在电子税务局提交后，把回执编号和实缴金额填回来，台账自动更新，不代替申报。
              </p>
              <div className="mt-2 grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
                <label className="text-label">
                  回执编号
                  <input
                    className={`${field} mt-1 w-full`}
                    value={receipt.receiptNo}
                    onChange={(e) => setReceipt((s) => ({ ...s, receiptNo: e.target.value }))}
                    placeholder="电子税务局返回的编号"
                  />
                </label>
                <label className="text-label">
                  申报日期
                  <input
                    type="date"
                    className={`${field} mt-1 w-full`}
                    value={receipt.declaredAt}
                    onChange={(e) => setReceipt((s) => ({ ...s, declaredAt: e.target.value }))}
                  />
                </label>
                <label className="text-label">
                  实缴合计
                  <input
                    className={`${field} mt-1 w-full`}
                    value={receipt.totalAmount}
                    onChange={(e) => setReceipt((s) => ({ ...s, totalAmount: e.target.value }))}
                  />
                </label>
                <label className="text-label">
                  状态
                  <select
                    className={`${field} mt-1 w-full`}
                    value={receipt.status}
                    onChange={(e) =>
                      setReceipt((s) => ({
                        ...s,
                        status: e.target.value as 'pending' | 'paid',
                      }))
                    }
                  >
                    <option value="pending">已申报待缴</option>
                    <option value="paid">已申报已缴</option>
                  </select>
                </label>
                <label className="text-label sm:col-span-2">
                  备注
                  <input
                    className={`${field} mt-1 w-full`}
                    value={receipt.note}
                    onChange={(e) => setReceipt((s) => ({ ...s, note: e.target.value }))}
                    placeholder="选填"
                  />
                </label>
              </div>
              <div className="mt-2 flex justify-end">
                <Button size="sm" onClick={() => void submitReceipt()} disabled={saving || !draft}>
                  <FileCheck2 className="mr-1 h-3.5 w-3.5" />
                  登记回执并落账
                </Button>
              </div>
            </div>
          </Card>

          {summary?.unitRate && !summary.unitRate.ready && (
            <div className="rounded-lg border border-warning/30 bg-warning/10 p-3 text-sm">
              <p className="font-medium text-warning">单位费率缺口</p>
              <ul className="mt-1 list-disc pl-5 text-label text-muted-foreground">
                {summary.unitRate.issues.map((it) => (
                  <li key={it}>{it}</li>
                ))}
              </ul>
            </div>
          )}

          <Card title="参保档案" actions={<Save className="h-4 w-4 text-muted-foreground" />}>
            <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
              <label className="text-label">
                参保人
                <input
                  className={`${field} mt-1 w-full`}
                  value={form.insuredName}
                  onChange={(e) => setForm((s) => ({ ...s, insuredName: e.target.value }))}
                  placeholder="姓名"
                />
              </label>
              <label className="text-label">
                参保类型
                <select
                  className={`${field} mt-1 w-full`}
                  value={form.insuredType}
                  onChange={(e) =>
                    setForm((s) => ({ ...s, insuredType: e.target.value as InsuredType }))
                  }
                >
                  <option value="unit">单位职工</option>
                  <option value="flexible">灵活就业</option>
                  <option value="resident">城乡居民</option>
                </select>
              </label>
              <label className="text-label">
                参保地
                <input
                  className={`${field} mt-1 w-full`}
                  value={form.regionName}
                  onChange={(e) => setForm((s) => ({ ...s, regionName: e.target.value }))}
                  placeholder="长春市"
                />
              </label>
              <label className="text-label">
                每月缴费日
                <input
                  type="number"
                  min={1}
                  max={31}
                  className={`${field} mt-1 w-full`}
                  value={form.payDay}
                  onChange={(e) => setForm((s) => ({ ...s, payDay: e.target.value }))}
                />
              </label>
              <label className="text-label">
                养老状态
                <select
                  className={`${field} mt-1 w-full`}
                  value={form.pensionStatus}
                  onChange={(e) => setForm((s) => ({ ...s, pensionStatus: e.target.value }))}
                >
                  <option value="active">在缴</option>
                  <option value="suspended">暂停</option>
                  <option value="none">未参</option>
                </select>
              </label>
              <label className="text-label">
                医疗状态
                <select
                  className={`${field} mt-1 w-full`}
                  value={form.medicalStatus}
                  onChange={(e) => setForm((s) => ({ ...s, medicalStatus: e.target.value }))}
                >
                  <option value="active">在缴</option>
                  <option value="suspended">暂停</option>
                  <option value="none">未参</option>
                </select>
              </label>
              <label className="text-label">
                养老基数
                <input
                  className={`${field} mt-1 w-full`}
                  value={form.pensionBase}
                  onChange={(e) => setForm((s) => ({ ...s, pensionBase: e.target.value }))}
                  placeholder="选填"
                />
              </label>
              <label className="text-label">
                医疗基数
                <input
                  className={`${field} mt-1 w-full`}
                  value={form.medicalBase}
                  onChange={(e) => setForm((s) => ({ ...s, medicalBase: e.target.value }))}
                  placeholder="选填"
                />
              </label>
              <label className="text-label">
                每月养老
                <input
                  className={`${field} mt-1 w-full`}
                  value={form.monthlyPension}
                  onChange={(e) => setForm((s) => ({ ...s, monthlyPension: e.target.value }))}
                  placeholder="实缴金额"
                />
              </label>
              <label className="text-label">
                每月医疗
                <input
                  className={`${field} mt-1 w-full`}
                  value={form.monthlyMedical}
                  onChange={(e) => setForm((s) => ({ ...s, monthlyMedical: e.target.value }))}
                  placeholder="实缴金额"
                />
              </label>
              <label className="text-label">
                起缴月份
                <input
                  type="month"
                  className={`${field} mt-1 w-full`}
                  value={form.startMonth}
                  onChange={(e) => setForm((s) => ({ ...s, startMonth: e.target.value }))}
                />
              </label>
              <label className="text-label">
                备注
                <input
                  className={`${field} mt-1 w-full`}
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

          <Card title="每月缴费台账" actions={<Plus className="h-4 w-4 text-muted-foreground" />}>
            <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-6">
              <label className="text-label">
                月份
                <input
                  type="month"
                  className={`${field} mt-1 w-full`}
                  value={pay.periodMonth}
                  onChange={(e) => setPay((s) => ({ ...s, periodMonth: e.target.value }))}
                />
              </label>
              <label className="text-label">
                养老金额
                <input
                  className={`${field} mt-1 w-full`}
                  value={pay.pensionAmount}
                  onChange={(e) => setPay((s) => ({ ...s, pensionAmount: e.target.value }))}
                  placeholder="留空取档案"
                />
              </label>
              <label className="text-label">
                医疗金额
                <input
                  className={`${field} mt-1 w-full`}
                  value={pay.medicalAmount}
                  onChange={(e) => setPay((s) => ({ ...s, medicalAmount: e.target.value }))}
                  placeholder="留空取档案"
                />
              </label>
              <label className="text-label">
                状态
                <select
                  className={`${field} mt-1 w-full`}
                  value={pay.status}
                  onChange={(e) => setPay((s) => ({ ...s, status: e.target.value as PayStatus }))}
                >
                  <option value="paid">已缴</option>
                  <option value="pending">待缴</option>
                  <option value="failed">失败</option>
                </select>
              </label>
              <label className="text-label">
                缴费日期
                <input
                  type="date"
                  className={`${field} mt-1 w-full`}
                  value={pay.paidAt}
                  onChange={(e) => setPay((s) => ({ ...s, paidAt: e.target.value }))}
                />
              </label>
              <label className="text-label">
                凭证号
                <input
                  className={`${field} mt-1 w-full`}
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

            <div className="mt-4 overflow-x-auto">
              {summary?.payments.length ? (
                <table className="w-full text-sm">
                  <thead>
                    <tr>
                      <th className={th}>月份</th>
                      <th className={th}>养老</th>
                      <th className={th}>医疗</th>
                      <th className={th}>合计</th>
                      <th className={th}>状态</th>
                      <th className={th}>缴费日</th>
                      <th className={th}>凭证号</th>
                      <th className={th}>操作</th>
                    </tr>
                  </thead>
                  <tbody>
                    {summary.payments.map((p) => (
                      <tr key={p.id} className="border-t border-stroke-subtle">
                        <td className={td}>{p.periodMonth}</td>
                        <td className={td}>¥ {moneyText(p.pensionAmount)}</td>
                        <td className={td}>¥ {moneyText(p.medicalAmount)}</td>
                        <td className={td}>¥ {moneyText(p.totalAmount)}</td>
                        <td className={td}>
                          <Badge status={STATUS_LABEL[p.status] ?? p.status} />
                        </td>
                        <td className={td}>{p.paidAt ?? '—'}</td>
                        <td className={td}>{p.voucherNo || '—'}</td>
                        <td className={td}>
                          <button className={btnGhost} onClick={() => void removePayment(p.id)}>
                            <Trash2 className="h-3.5 w-3.5" />
                            删除
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              ) : (
                <Empty text="还没有缴费记录，先保存参保档案，再把最近一个月落账。" />
              )}
            </div>
          </Card>

          <p className="text-label text-muted-foreground">
            说明：本页生成待申报数据并登记官方回执，不代提交、不代缴。真实申报、缴费请走吉林省电子税务局「地方特色
            - 社保业务」；凭证号以官方回执为准。参保类型选择「单位职工」时，按参保地 + 当年费率试算四项明细。
          </p>
        </div>
      </HasPermi>
    </FeaturePageShell>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
