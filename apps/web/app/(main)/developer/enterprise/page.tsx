// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * 企业服务页(2026-09-17 立,补强 61,developer 中心)。
 * 企业认证 / 发票申请(对已支付订单)/ 对公结算(登记打款凭证,admin 确认后
 * 订单自动完成并激活订阅)/ 合同列表与签署。
 */
import * as React from 'react'
import { ToneBadge } from '@/components/common/tone-badge'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { Building2 } from 'lucide-react'

import {
  Loading,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Input,
  NativeSelect,
} from '@ihui/ui-react'
import { fetchApi } from '@/lib/api'
import { AuthGatePrompt, PageShell } from '@/components/common'
import { ErrorState } from '@/components/common/ErrorState'
import { useAuthGate } from '@/hooks/use-auth-gate'
import { apiFailureToError, toUserFriendlyMessage } from '@ihui/shared/utils'
import { formatYuan as yuan } from '@/lib/display-currency'
import { AiAssistButton } from '@/components/ai/ai-assist'

interface OrderLite {
  id: string
  orderNo: string
  amount: number
  targetTitle: string | null
}
interface Profile {
  companyName: string
  creditCode: string
  contactName: string
  contactPhone: string
  status: string
  rejectReason: string | null
}
interface Invoice {
  id: string
  orderNo: string
  title: string
  amountCents: number
  status: string
  invoiceNo: string | null
}
interface Contract {
  id: string
  contractNo: string
  title: string
  amountCents: number
  status: string
}
interface Voucher {
  id: string
  orderNo: string
  amountCents: number
  payerCompany: string
  status: string
}

const BADGE: Record<string, string> = {
  pending: 'bg-amber-500/10 text-amber-600 dark:text-amber-400',
  approved: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400',
  issued: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400',
  confirmed: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400',
  active: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400',
  rejected: 'bg-red-500/10 text-red-600 dark:text-red-400',
  pending_sign: 'bg-sky-500/10 text-sky-600 dark:text-sky-400',
}

export default function DeveloperEnterprisePage() {
  const t = useTranslations('developerEnterprisePage')
  const tc = useTranslations('common')
  const qc = useQueryClient()
  const [msg, setMsg] = React.useState('')
  const [listLimit, setListLimit] = React.useState(20)
  const [busy, setBusy] = React.useState(false)
  const [profile, setProfile] = React.useState({
    companyName: '',
    creditCode: '',
    legalPerson: '',
    contactName: '',
    contactPhone: '',
    licenseUrl: '',
  })
  const [invoice, setInvoice] = React.useState({
    orderId: '',
    invoiceType: 'plain',
    title: '',
    taxId: '',
    email: '',
  })
  const [voucher, setVoucher] = React.useState({ orderNo: '', payerCompany: '', voucherUrl: '' })

  // 登录态门：确认中先显加载，确未登录显本页专属引导，未登录不发注定 401 的请求
  const { ready, allow } = useAuthGate()

  const profileQ = useQuery({
    queryKey: ['developer', 'enterprise', 'profile'],
    queryFn: async () => {
      const r = await fetchApi<{ profile: Profile | null }>('/api/developer/enterprise/profile')
      if (!r.success) throw apiFailureToError(r)
      return r.data.profile
    },
    enabled: allow,
  })
  const paidQ = useQuery({
    queryKey: ['developer', 'enterprise', 'paid-orders'],
    queryFn: async () => {
      const r = await fetchApi<{ list: OrderLite[] }>(
        '/api/developer/enterprise/invoice-eligible-orders',
      )
      if (!r.success) throw apiFailureToError(r)
      return r.data.list
    },
    enabled: allow,
  })
  const pendingQ = useQuery({
    queryKey: ['developer', 'enterprise', 'pending-orders'],
    queryFn: async () => {
      const r = await fetchApi<{ list: OrderLite[] }>('/api/developer/enterprise/pending-orders')
      if (!r.success) throw apiFailureToError(r)
      return r.data.list
    },
    enabled: allow,
  })
  const listsQ = useQuery({
    queryKey: ['developer', 'enterprise', 'lists', listLimit],
    queryFn: async () => {
      const [inv, ct, cp] = await Promise.all([
        fetchApi<{ list: Invoice[]; total?: number }>(
          `/api/developer/enterprise/invoices?page=1&pageSize=${listLimit}`,
        ),
        fetchApi<{ list: Contract[]; total?: number }>(
          `/api/developer/enterprise/contracts?page=1&pageSize=${listLimit}`,
        ),
        fetchApi<{ list: Voucher[]; total?: number }>(
          `/api/developer/enterprise/corporate-payments?page=1&pageSize=${listLimit}`,
        ),
      ])
      if (!inv.success || !ct.success || !cp.success) throw new Error(t('loadFailed'))
      return {
        invoices: inv.data.list,
        invoicesTotal: inv.data.total ?? inv.data.list.length,
        contracts: ct.data.list,
        contractsTotal: ct.data.total ?? ct.data.list.length,
        vouchers: cp.data.list,
        vouchersTotal: cp.data.total ?? cp.data.list.length,
      }
    },
    enabled: allow,
  })

  const post = async (path: string, body: unknown) => {
    setBusy(true)
    setMsg('')
    try {
      const r = await fetchApi(path, { method: 'POST', body: JSON.stringify(body) })
      if (!r.success) throw apiFailureToError(r)
      setMsg(t('submittedPending'))
      void qc.invalidateQueries({ queryKey: ['developer', 'enterprise'] })
    } catch (e) {
      setMsg(toUserFriendlyMessage(e))
    } finally {
      setBusy(false)
    }
  }

  const submitProfile = async () => {
    setBusy(true)
    setMsg('')
    try {
      const r = await fetchApi('/api/developer/enterprise/profile', {
        method: 'PUT',
        body: JSON.stringify(profile),
      })
      if (!r.success) throw apiFailureToError(r)
      setMsg(t('profileSubmitted'))
      void profileQ.refetch()
    } catch (e) {
      setMsg(toUserFriendlyMessage(e))
    } finally {
      setBusy(false)
    }
  }

  if (!ready) {
    return (
      <PageShell className="space-y-4">
        <p className="flex items-center justify-center gap-2 py-10 text-center text-body text-muted-foreground">
          <Loading iconOnly size="md" className="h-4 w-4" />
          {tc('loading')}
        </p>
      </PageShell>
    )
  }

  if (!allow) {
    return (
      <PageShell className="space-y-4">
        <h1 className="flex items-center gap-2 page-title">
          <Building2 className="h-5 w-5" aria-hidden />
          {t('title')}
        </h1>
        <p className="text-body text-muted-foreground">{t('subtitle')}</p>
        <AuthGatePrompt message={t('loginRequired')} />
      </PageShell>
    )
  }

  const p = profileQ.data
  const firstErr = profileQ.error ?? paidQ.error ?? pendingQ.error

  return (
    <PageShell className="space-y-4">
      <h1 className="flex items-center gap-2 page-title">
        <Building2 className="h-5 w-5" aria-hidden />
        {t('title')}
      </h1>
      <p className="text-body text-muted-foreground">{t('subtitle')}</p>
      {firstErr && (
        <ErrorState
          message={tc('loadFailed')}
          hint={toUserFriendlyMessage(firstErr)}
          onRetry={() => {
            void profileQ.refetch()
            void paidQ.refetch()
            void pendingQ.refetch()
          }}
          retryLabel={tc('retry')}
        />
      )}
      {msg && <p className="text-body text-muted-foreground">{msg}</p>}

      {/* 企业认证 */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            {t('verification')}
            {p && <ToneBadge status={p.status} tone={BADGE} />}
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          {p?.status === 'rejected' && p.rejectReason && (
            <p className="text-label text-destructive">
              {t('rejectedReason', { reason: p.rejectReason })}
            </p>
          )}
          {p?.status === 'approved' ? (
            <p className="text-body text-muted-foreground">
              {t('approvedText', { company: p.companyName })}
            </p>
          ) : (
            <>
              <div className="grid gap-2 min-[640px]:grid-cols-2">
                <Input
                  placeholder={t('placeholderCompany')}
                  value={profile.companyName}
                  onChange={(e) => setProfile({ ...profile, companyName: e.target.value })}
                />
                <Input
                  placeholder={t('placeholderCreditCode')}
                  value={profile.creditCode}
                  onChange={(e) => setProfile({ ...profile, creditCode: e.target.value })}
                />
                <Input
                  placeholder={t('placeholderLegalPerson')}
                  value={profile.legalPerson}
                  onChange={(e) => setProfile({ ...profile, legalPerson: e.target.value })}
                />
                <Input
                  placeholder={t('placeholderContact')}
                  value={profile.contactName}
                  onChange={(e) => setProfile({ ...profile, contactName: e.target.value })}
                />
                <Input
                  placeholder={t('placeholderPhone')}
                  value={profile.contactPhone}
                  onChange={(e) => setProfile({ ...profile, contactPhone: e.target.value })}
                />
                <Input
                  placeholder={t('placeholderLicense')}
                  value={profile.licenseUrl}
                  onChange={(e) => setProfile({ ...profile, licenseUrl: e.target.value })}
                />
              </div>
              <Button
                size="sm"
                disabled={
                  busy ||
                  !profile.companyName ||
                  !profile.creditCode ||
                  !profile.contactName ||
                  !profile.contactPhone
                }
                onClick={submitProfile}
              >
                <span>{p ? t('resubmit') : t('submitAuth')}</span>
              </Button>
            </>
          )}
        </CardContent>
      </Card>

      {/* 发票申请 */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">{t('invoiceTitle')}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          <p className="text-label text-muted-foreground">{t('invoiceDesc')}</p>
          <div className="grid gap-2 min-[640px]:grid-cols-2">
            <NativeSelect
              className="rounded-md border border-line-container bg-background px-3 py-2 text-body"
              value={invoice.orderId}
              onChange={(e) => setInvoice({ ...invoice, orderId: e.target.value })}
              aria-label={t('selectPaidOrder')}
            >
              <option value="">{t('selectPaidOrder')}</option>
              {(paidQ.data ?? []).map((o) => (
                <option key={o.id} value={o.id}>
                  {o.orderNo} {yuan(o.amount)} {o.targetTitle ?? ''}
                </option>
              ))}
            </NativeSelect>
            <NativeSelect
              className="rounded-md border border-line-container bg-background px-3 py-2 text-body"
              value={invoice.invoiceType}
              onChange={(e) => setInvoice({ ...invoice, invoiceType: e.target.value })}
              aria-label={t('invoiceType')}
            >
              <option value="plain">{t('invoiceTypePlain')}</option>
              <option value="vat_special">{t('invoiceTypeSpecial')}</option>
            </NativeSelect>
            <Input
              placeholder={t('placeholderInvoiceTitle')}
              value={invoice.title}
              onChange={(e) => setInvoice({ ...invoice, title: e.target.value })}
            />
            <Input
              placeholder={t('placeholderTaxId')}
              value={invoice.taxId}
              onChange={(e) => setInvoice({ ...invoice, taxId: e.target.value })}
            />
            <Input
              placeholder={t('placeholderEmail')}
              value={invoice.email}
              onChange={(e) => setInvoice({ ...invoice, email: e.target.value })}
            />
          </div>
          <Button
            size="sm"
            disabled={
              busy || !invoice.orderId || !invoice.title || !invoice.taxId || !invoice.email
            }
            // method: POST (post() 为同文件 wrapper,路由脚本作用域推断会误判为 PUT)
            onClick={() => post('/api/developer/enterprise/invoices', invoice)}
          >
            <span>{t('submitInvoice')}</span>
          </Button>
          <div className="space-y-1.5 pt-1">
            {(listsQ.data?.invoices ?? []).map((v) => (
              <div
                key={v.id}
                className="flex flex-wrap items-center gap-2 rounded-md px-2 py-1.5 text-label"
              >
                <ToneBadge status={v.status} tone={BADGE} />
                <span className="font-medium">{v.title}</span>
                <span className="text-muted-foreground">{v.orderNo}</span>
                <span>{yuan(v.amountCents)}</span>
                {v.invoiceNo && (
                  <span className="text-muted-foreground">
                    {t('invoiceNo', { no: v.invoiceNo })}
                  </span>
                )}
              </div>
            ))}
            {(listsQ.data?.invoices.length ?? 0) < (listsQ.data?.invoicesTotal ?? 0) ? (
              <Button size="sm" variant="outline" onClick={() => setListLimit((n) => n + 20)}>
                {tc('viewMore')}
              </Button>
            ) : null}
          </div>
        </CardContent>
      </Card>

      {/* 对公结算 */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">{t('corporateTitle')}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          <p className="text-label text-muted-foreground">{t('corporateDesc')}</p>
          <div className="grid gap-2 min-[640px]:grid-cols-2">
            <NativeSelect
              className="rounded-md border border-line-container bg-background px-3 py-2 text-body"
              value={voucher.orderNo}
              onChange={(e) => setVoucher({ ...voucher, orderNo: e.target.value })}
              aria-label={t('selectPendingOrder')}
            >
              <option value="">{t('selectPendingOrder')}</option>
              {(pendingQ.data ?? []).map((o) => (
                <option key={o.id} value={o.orderNo}>
                  {o.orderNo} {yuan(o.amount)} {o.targetTitle ?? ''}
                </option>
              ))}
            </NativeSelect>
            <Input
              placeholder={t('placeholderPayer')}
              value={voucher.payerCompany}
              onChange={(e) => setVoucher({ ...voucher, payerCompany: e.target.value })}
            />
            <Input
              placeholder={t('placeholderVoucherUrl')}
              value={voucher.voucherUrl}
              onChange={(e) => setVoucher({ ...voucher, voucherUrl: e.target.value })}
            />
          </div>
          <Button
            size="sm"
            disabled={busy || !voucher.orderNo || !voucher.payerCompany}
            // method: POST (post() 为同文件 wrapper,路由脚本作用域推断会误判为 PUT)
            onClick={() => post('/api/developer/enterprise/corporate-payments', voucher)}
          >
            <span>{t('submitVoucher')}</span>
          </Button>
          <div className="space-y-1.5 pt-1">
            {(listsQ.data?.vouchers ?? []).map((v) => (
              <div
                key={v.id}
                className="flex flex-wrap items-center gap-2 rounded-md px-2 py-1.5 text-label"
              >
                <ToneBadge status={v.status} tone={BADGE} />
                <span className="font-medium">{v.payerCompany}</span>
                <span className="text-muted-foreground">{v.orderNo}</span>
                <span>{yuan(v.amountCents)}</span>
              </div>
            ))}
            {(listsQ.data?.vouchers.length ?? 0) < (listsQ.data?.vouchersTotal ?? 0) ? (
              <Button size="sm" variant="outline" onClick={() => setListLimit((n) => n + 20)}>
                {tc('viewMore')}
              </Button>
            ) : null}
          </div>
        </CardContent>
      </Card>

      {/* 合同 */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">{t('contractsTitle')}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          {listsQ.isLoading ? (
            <div className="flex items-center justify-center py-6 text-muted-foreground">
              <Loading iconOnly size="md" className="mr-2 h-4 w-4" />
              {tc('loading')}
            </div>
          ) : listsQ.error ? (
            <ErrorState
              message={tc('loadFailed')}
              hint={toUserFriendlyMessage(listsQ.error)}
              onRetry={() => void listsQ.refetch()}
              retryLabel={tc('retry')}
              dense
            />
          ) : (listsQ.data?.contracts ?? []).length === 0 ? (
            <div className="flex flex-col items-start gap-2">
              <p className="text-label text-muted-foreground">{t('contractsEmpty')}</p>
              <AiAssistButton ctx={{ channel: 'list', errorCode: 'developer.contracts_empty' }} />
            </div>
          ) : (
            <>
              {(listsQ.data?.contracts ?? []).map((c) => (
                <div
                  key={c.id}
                  className="flex flex-wrap items-center gap-2 rounded-md px-2 py-1.5 text-label"
                >
                  <ToneBadge status={c.status} tone={BADGE} />
                  <span className="font-medium">{c.title}</span>
                  <span className="text-muted-foreground">{c.contractNo}</span>
                  <span>{yuan(c.amountCents)}</span>
                  <Button
                    size="xs"
                    disabled={busy || c.status !== 'pending_sign'}
                    // method: POST (post() 为同文件 wrapper,路由脚本作用域推断会误判为 PUT)
                    onClick={() => post(`/api/developer/enterprise/contracts/${c.id}/sign`, {})}
                  >
                    <span>{t('signConfirm')}</span>
                  </Button>
                </div>
              ))}
              {(listsQ.data?.contracts.length ?? 0) < (listsQ.data?.contractsTotal ?? 0) ? (
                <Button size="sm" variant="outline" onClick={() => setListLimit((n) => n + 20)}>
                  {tc('viewMore')}
                </Button>
              ) : null}
            </>
          )}
        </CardContent>
      </Card>
    </PageShell>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
